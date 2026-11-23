# Free deployment and team handoff

PotholeAI uses Vercel Hobby for the static site and one Oracle Cloud Infrastructure (OCI) Always Free Ampere A1 VM for the FastAPI API. The browser uploads directly to the API over HTTPS. The frontend uses the existing scanner and API formats.

## Prerequisites

- OCI Always Free capacity in the tenancy's home region. Select an Always Free-eligible Ubuntu Arm64 image and `VM.Standard.A1.Flex` with **2 OCPUs, 12 GB RAM, and a 50 GB boot volume**, within the tenancy's total free allowances. OCI can require payment-card verification, and scarce capacity or idle reclamation can interrupt availability. Stay on the free account and check every resource is Always Free-eligible. [OCI limits](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm) · [OCI account FAQ](https://www.oracle.com/cloud/free/faq/)
- An eligible noncommercial Vercel Hobby project and a browser-visible API hostname. Use an existing DNS name or a free [Duck DNS subdomain](https://www.duckdns.org/about.jsp). Vercel Hobby Git imports have restrictions on organization-owned repositories. [Vercel terms](https://vercel.com/legal/terms) · [Vercel Git limits](https://vercel.com/docs/limits#connecting-a-project-to-a-git-repository)
- Confirm rights to publish the app and use the dataset and checkpoint for the planned audience. Review [Ultralytics licensing](https://www.ultralytics.com/license) with the team before publication.

Render and Railway's free web plans have roughly half a GB of RAM. Video loads a model in a second process while the image model stays resident. The Arm64 CPU packages have published wheels, but the container and maximum video workload still need verification on the target VM. Treat this as a course demo with a single API instance.

## 1. Prepare the GitHub revision

Run these commands later, after the team approves staging and publication. Use the existing `feature/model-integration` branch and confirm `origin` is the intended team repository.

```bash
git status --short --branch
git check-ignore -v backend/models/best.pt backend/.env .env.local .model-verification.local/
git add -- .gitignore .dockerignore .env.example README.md SECURITY.md +  vercel.json docs/DEPLOYMENT.md backend/.env.example backend/README.md +  backend/Dockerfile backend/inference.py backend/main.py backend/request_limits.py +  backend/requirements.txt backend/video.py src/components/ScannerModal.tsx +  src/components/StatsSection.tsx src/components/hooks/use-image-upload.ts +  src/lib/scannerApi.ts src/vite-env.d.ts
git diff --cached --check
git diff --cached --name-only
git ls-files -- '*.pt' '*.pth'
```

Review the staged changes and confirm the last command prints nothing. Share the checkpoint with authorized teammates through the existing private storage. Keep it outside the PR and image build context.

After approval, publish the branch and open a PR against the team's default branch.

```bash
git commit -m "Finalize YOLO26m integration and deployment handoff"
git push -u origin feature/model-integration
```

## 2. Prepare the free API VM

1. Provision the Always Free VM in a public subnet with an ephemeral public IPv4. Configure OCI ingress and the VM firewall to allow TCP 80 and 443 to Caddy and TCP 22 from the administrators' IPs. Leave port 8000 closed publicly. Point the API hostname to the VM's public IPv4.
2. On Ubuntu, install [Docker Engine](https://docs.docker.com/engine/install/ubuntu/) and [Caddy](https://caddyserver.com/docs/install#debian-ubuntu-raspbian) from their official instructions. Clone the approved repo revision on the VM. Build for the VM's native Arm64 architecture.

   ```bash
   git clone --branch feature/model-integration <github-repo-url> PotholeAI
   cd PotholeAI
   sudo docker build -f backend/Dockerfile -t potholeai-api:handoff .
   ```

3. Transfer the model once from the authorized local copy. On the local machine, substitute the public IPv4 for `VM_IP`.

   ```bash
   scp backend/models/best.pt ubuntu@VM_IP:~/potholeai-best.pt
   ```

   On the VM, verify the checksum before installing the file. The container uses group ID `10001` to read the mounted file.

   ```bash
   printf '%s  %s\n' 6f1d831fc60fbc04d9c8860f1cca0ecbc32c19a11feff0f52424f1d43af035a2 +     "$HOME/potholeai-best.pt" | sha256sum --check - &&
   sudo install -d -m 0750 /srv/potholeai/models &&
   sudo install -o root -g 10001 -m 0640 "$HOME/potholeai-best.pt" /srv/potholeai/models/best.pt &&
   rm -- "$HOME/potholeai-best.pt"
   ```

4. Reserve the Vercel project name and use its exact production origin. Create `$HOME/potholeai-backend.env` on the VM with owner-only permissions. Substitute the actual Vercel origin and add any fixed preview origin on the same line, separated by a comma.

   ```dotenv
   MODEL_PATH=/models/best.pt
   CORS_ORIGINS=https://your-project.vercel.app
   SCAN_RATE_PER_IP=12
   SCAN_RATE_GLOBAL=60
   UVICORN_HOST=127.0.0.1
   UVICORN_PORT=8000
   FORWARDED_ALLOW_IPS=127.0.0.1
   ```

   `MODEL_PATH` is a container path. The rate limits are configurable positive integers per 60 seconds. The container sets CPU thread defaults (`OMP_NUM_THREADS=2`, `MKL_NUM_THREADS=2`), enables safe model loading, and uses a writable temporary Ultralytics config directory. Trust the local Caddy proxy only. It supplies the client IP for per-IP limits. [Uvicorn settings](https://www.uvicorn.org/settings/#http) · [Caddy forwarded headers](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy#headers)

   ```bash
   sudo docker run -d --name potholeai-api --restart unless-stopped --init +     --network host --env-file "$HOME/potholeai-backend.env" +     --mount type=bind,source=/srv/potholeai/models/best.pt,target=/models/best.pt,readonly +     potholeai-api:handoff
   curl --fail http://127.0.0.1:8000/health
   ```

   Expect `{"ready":true}`. On failure, inspect `sudo docker logs potholeai-api` and check the model mount, file permissions, and checksum.

5. Set `/etc/caddy/Caddyfile` on the VM. Replace the sample hostname. Caddy terminates HTTPS, caps slow uploads, and forwards progress without using a mode that suppresses cancellation.

   ```caddyfile
   {
     servers {
       timeouts {
         read_header 10s
         read_body 90s
       }
     }
   }

   potholeai-api.duckdns.org {
     reverse_proxy 127.0.0.1:8000 {
       flush_interval 100ms
     }
   }
   ```

   ```bash
   sudo caddy validate --config /etc/caddy/Caddyfile
   sudo systemctl reload caddy
   curl --fail https://potholeai-api.duckdns.org/health
   ```

   For a team-only test, restrict TCP 443 in the OCI networking rules to the testers' public IPs after certificate issuance, or use an equivalent access control that still permits certificate renewal. The browser contacts the API from the tester's network. Keep the API rate and concurrency limits even with restricted ingress.

## 3. Connect Vercel and verify staging

1. Import the approved branch into an eligible Vercel Hobby project. Set the **repository root**, **Vite** preset, and **Node.js 22.x**. [`vercel.json`](../vercel.json) sets `npm ci`, `npm run build`, and `dist`. Use the approved branch as the initial production branch for the demo project, or add the exact preview origin to the backend CORS list before testing it.
2. Set `VITE_API_BASE_URL=https://potholeai-api.duckdns.org` using the actual HTTPS API hostname. Set it for the deployment environment before the build. The value is public and baked into the frontend. Use the same actual frontend origin in `CORS_ORIGINS`, then rebuild or restart as appropriate after changes.
3. Confirm HTTPS health and browser CORS. Scan the sample road image and a camera still. Test a short MP4 and WebM, confirm progress arrives before results, cancel a video and retry, then test a near-limit upload and a 60-sample clip. Note peak RAM, processing time, and whether one image plus one video still works. A 10-second, 30 fps clip needs Frame Skip 4 or higher. Review the fixed [API limits](../backend/README.md#endpoints) before doing this test.
4. Before wider release, confirm the team's privacy and licensing decisions and review the hosted results. CORS and rate limits leave the API anonymous. Use approved media, keep the initial audience small, and monitor response times and temporary disk use.
