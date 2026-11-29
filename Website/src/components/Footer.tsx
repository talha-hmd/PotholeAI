import React, { useState } from 'react';
import { motion } from 'framer-motion';

interface TeamMemberLink {
  name: string;
  initial: string;
  href: string;
  avatarUrl?: string;
  bgColor: string;
  textColor: string;
  isPlaceholder?: boolean;
}

const TEAM_MEMBERS: TeamMemberLink[] = [
  {
    name: 'Muhammad Talha',
    initial: 'M',
    href: 'https://www.linkedin.com/in/muhammad-talha-hmd/',
    avatarUrl: 'https://unavatar.io/linkedin/muhammad-talha-hmd?fallback=false',
    bgColor: '#f2a649',
    textColor: '#111111',
  },
  {
    name: 'Zuhar Faisal',
    initial: 'Z',
    href: 'https://www.linkedin.com/in/zuhar-faisal-8851a61a5/',
    avatarUrl: 'https://unavatar.io/linkedin/zuhar-faisal-8851a61a5?fallback=false',
    bgColor: '#9c6849',
    textColor: '#ffffff',
  },
  {
    name: 'Ramsha Khalid Cheema',
    initial: 'R',
    href: 'https://www.linkedin.com/in/ramsha-khalid-cheema/',
    avatarUrl: 'https://unavatar.io/linkedin/ramsha-khalid-cheema?fallback=false',
    bgColor: '#dca02e',
    textColor: '#111111',
  },
  {
    name: 'Team Member 4',
    initial: 'T',
    href: '#',
    bgColor: '#1f2937',
    textColor: '#ffffff',
    isPlaceholder: true,
  },
];

const OverlappingAvatar: React.FC<{ member: TeamMemberLink; index: number }> = ({
  member,
  index,
}) => {
  const [imgError, setImgError] = useState(false);
  const showImage = Boolean(member.avatarUrl && !imgError);

  return (
    <motion.a
      href={member.href}
      target={member.isPlaceholder ? undefined : '_blank'}
      rel={member.isPlaceholder ? undefined : 'noopener noreferrer'}
      title={member.name}
      aria-label={`LinkedIn, ${member.name}`}
      onClick={(e) => {
        if (member.isPlaceholder) e.preventDefault();
      }}
      whileHover={{ y: -4, scale: 1.08, zIndex: 30 }}
      whileTap={{ scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 380, damping: 22 }}
      style={{
        backgroundColor: member.bgColor,
        color: member.textColor,
        zIndex: index + 1,
      }}
      className={`group relative flex w-[50px] h-[50px] md:w-[54px] md:h-[54px] shrink-0 items-center justify-center rounded-full ring-[3.5px] ring-[#f9fafb] shadow-[0_6px_16px_-4px_rgba(10,10,10,0.28)] cursor-pointer select-none no-underline ${
        index > 0 ? '-ml-3.5' : ''
      }`}
    >
      <div className="w-full h-full rounded-full overflow-hidden flex items-center justify-center">
        {showImage ? (
          <img
            src={member.avatarUrl}
            alt={member.name}
            onError={() => setImgError(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <span className="text-[19px] md:text-[21px] font-semibold tracking-[-0.03em] leading-none uppercase">
            {member.initial}
          </span>
        )}
      </div>

      {/* Hover Tooltip with Full Name */}
      <span
        role="tooltip"
        className="pointer-events-none absolute -top-[40px] left-1/2 -translate-x-1/2 whitespace-nowrap rounded-[8px] bg-black px-[10px] py-[5px] text-[11px] font-medium leading-[16px] text-white opacity-0 shadow-md transition-opacity duration-150 group-hover:opacity-100"
      >
        {member.name}
      </span>
    </motion.a>
  );
};

export const Footer: React.FC = () => {
  return (
    <footer className="flex flex-col items-center mt-[144px] md:mt-[220px] pb-[48px] md:pb-[80px] px-4 md:px-6">
      {/* Horizontal Footer Divider */}
      <div className="w-full max-w-[960px] mb-[64px] md:mb-[96px]">
        <div className="w-full h-[1px] bg-[#d8dce3]" />
      </div>

      {/* Large Centered Brand Lockup (Icon + PotholeAI) */}
      <motion.div
        initial={{ opacity: 0, y: 24, filter: 'blur(10px)' }}
        whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
        viewport={{ once: false, amount: 0.3 }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-[960px] flex items-center justify-center gap-4 md:gap-6 text-center mb-[56px] md:mb-[88px] select-none"
      >
        <img
          src="/assets/icon.svg"
          alt="PotholeAI Icon"
          className="w-[48px] h-[48px] md:w-[82px] md:h-[82px] object-contain shrink-0"
        />
        <h2
          className="text-[48px] md:text-[84px] font-semibold tracking-[-1.9px] md:tracking-[-3.4px] text-black leading-none"
          style={{ color: 'color(display-p3 0 0 0)' }}
        >
          PotholeAI
        </h2>
      </motion.div>

      {/* Desktop Bottom Bar */}
      <motion.div
        initial={{ opacity: 0, y: 16, filter: 'blur(8px)' }}
        whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
        viewport={{ once: false, amount: 0.3 }}
        transition={{ duration: 0.65, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
        className="hidden md:flex justify-between items-center w-full max-w-[960px]"
      >
        <div className="flex items-center gap-4 px-5 h-14 rounded-[12px] bg-gray-200">
          <span
            className="text-[13px] font-[360] tracking-[-0.13px] italic"
            style={{ color: 'color(display-p3 0 0 0)' }}
          >
            © 2026 Group 1, FAST-NUCES Lahore. AI Course Project.
          </span>
        </div>

        {/* Overlapping Circular Team Avatars */}
        <div className="flex items-center">
          {TEAM_MEMBERS.map((member, idx) => (
            <OverlappingAvatar key={member.name} member={member} index={idx} />
          ))}
        </div>
      </motion.div>

      {/* Mobile Bottom Bar */}
      <div className="flex md:hidden flex-col gap-[16px] items-center w-full max-w-[366px]">
        <div className="flex items-center justify-center">
          {TEAM_MEMBERS.map((member, idx) => (
            <OverlappingAvatar key={member.name} member={member} index={idx} />
          ))}
        </div>

        <div className="flex w-full min-h-[56px] py-3 items-center justify-center px-[20px] rounded-[12px] bg-[#e5e7eb] border-[0.5px] border-white/80 text-center">
          <span className="text-[13px] italic text-black">
            © 2026 Group 1, FAST-NUCES Lahore. AI Course Project.
          </span>
        </div>
      </div>
    </footer>
  );
};
