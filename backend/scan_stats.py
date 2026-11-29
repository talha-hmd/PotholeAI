from collections import Counter
from itertools import combinations, pairwise


def box_coverage(boxes, width, height):
    # Sweep horizontal strips and merge vertical intervals to count shared pixels once.
    edges = sorted({x for x1, _, x2, _ in boxes for x in (x1, x2)})
    area = 0.0
    for left, right in pairwise(edges):
        bottom = 0.0
        for y1, y2 in sorted((y1, y2) for x1, y1, x2, y2 in boxes if x1 < right and x2 > left):
            area += (right - left) * max(0, y2 - max(bottom, y1))
            bottom = max(bottom, y2)
    return round(100 * area / (width * height), 1)


def possible_duplicates(boxes):
    flagged = set()
    for (i, a), (j, b) in combinations(enumerate(boxes), 2):
        overlap = max(0, min(a[2], b[2]) - max(a[0], b[0])) * max(0, min(a[3], b[3]) - max(a[1], b[1]))
        smaller = min((a[2] - a[0]) * (a[3] - a[1]), (b[2] - b[0]) * (b[3] - b[1]))
        union = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - overlap
        if smaller > 0 and (overlap > 0.40 * union or overlap >= 0.90 * smaller):
            flagged.update((i, j))
    return len(flagged)


def image_stats(result):
    boxes = [item.bbox for item in result.detections]
    return {
        "possible_duplicates": possible_duplicates(boxes),
        "average_certainty": average_certainty(result.detections),
        "damage_area_percent": box_coverage(boxes, result.width, result.height),
    }


def average_certainty(detections):
    return round(100 * sum(d.confidence for d in detections) / len(detections)) if detections else None


def image_summary(result, stats):
    if not result.detections:
        return [
            {"title": "Scan Result", "text": "No potholes met the selected confidence threshold."},
            {"title": "Area Estimate", "text": "Detected boxes cover none of the image."},
        ]
    zones = Counter(
        ("left", "center", "right")[min(2, int(3 * (d.bbox[0] + d.bbox[2]) / (2 * result.width)))]
        for d in result.detections
    )
    location = zones.most_common(1)[0][0]
    return [
        {"title": "Hazard Zone", "text": f"The {location} has the most detected boxes."},
        {"title": "Box Coverage", "text": f"Boxes cover about {stats['damage_area_percent']}% of the image."},
        {
            "title": "Duplicate Check",
            "text": f"Review {stats['possible_duplicates']} potentially overlapping boxes."
            if stats["possible_duplicates"] else "No boxes had enough overlap to flag.",
        },
    ]


def video_summary(stats):
    return [
        {"title": "Damage Spread", "text": f"Potholes appeared in {stats['damage_frame_percent']}% of checked frames."},
        {"title": "Busiest Frame", "text": f"The busiest checked frame had {stats['worst_frame_count']} detections."},
        {"title": "Tracked Potholes", "text": f"The tracker reported {stats['tracked_potholes']} distinct track IDs."},
    ]
