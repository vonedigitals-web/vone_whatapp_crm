import struct
import zlib
import os

def create_app_icon_png(width, height):
    raw_rows = []
    
    # Emerald green colors: #10B981 -> (16, 185, 129), #047857 -> (4, 120, 87)
    for y in range(height):
        row = [0] # filter type None
        ny = y / (height - 1) if height > 1 else 0
        for x in range(width):
            nx = x / (width - 1) if width > 1 else 0
            
            # Rounded box distance from center
            cx, cy = abs(nx - 0.5) * 2, abs(ny - 0.5) * 2
            # Superellipse / rounded rect approximation
            r = (cx**4 + cy**4)**0.25
            
            if r > 0.96:
                # Transparent outside rounded badge
                row.extend([0, 0, 0, 0])
            else:
                # Gradient background
                t = (nx + ny) * 0.5
                bg_r = int(16 * (1 - t) + 4 * t)
                bg_g = int(185 * (1 - t) + 120 * t)
                bg_b = int(129 * (1 - t) + 87 * t)
                
                # Check if inside 'V' monogram
                vx = nx - 0.5
                vy = (ny - 0.28) / 0.44
                
                is_v = False
                if 0.0 <= vy <= 1.0:
                    left_center = -0.28 + 0.28 * vy
                    right_center = 0.28 - 0.28 * vy
                    thick = 0.075
                    if (abs(vx - left_center) < thick) or (abs(vx - right_center) < thick):
                        is_v = True
                
                # Check dot
                dot_dist = ((nx - 0.5)**2 + (ny - 0.79)**2)**0.5
                is_dot = dot_dist < 0.05
                
                # Subtle border
                is_border = 0.90 <= r <= 0.95
                
                if is_v or is_dot:
                    row.extend([255, 255, 255, 255])
                elif is_border:
                    row.extend([52, 211, 153, 255]) # #34d399 highlight
                else:
                    alpha = 255
                    if r > 0.92:
                        alpha = int(255 * (0.96 - r) / 0.04)
                    row.extend([bg_r, bg_g, bg_b, max(0, min(255, alpha))])
                    
        raw_rows.append(bytes(row))
        
    raw_data = b"".join(raw_rows)
    compressed = zlib.compress(raw_data, 9)
    
    png = b"\x89PNG\r\n\x1a\n"
    # IHDR
    ihdr_data = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    ihdr_crc = zlib.crc32(b"IHDR" + ihdr_data)
    png += struct.pack(">I", 13) + b"IHDR" + ihdr_data + struct.pack(">I", ihdr_crc)
    
    # IDAT
    idat_crc = zlib.crc32(b"IDAT" + compressed)
    png += struct.pack(">I", len(compressed)) + b"IDAT" + compressed + struct.pack(">I", idat_crc)
    
    # IEND
    iend_crc = zlib.crc32(b"IEND")
    png += struct.pack(">I", 0) + b"IEND" + struct.pack(">I", iend_crc)
    return png

root = os.path.dirname(os.path.abspath(__file__))
icon_512 = create_app_icon_png(512, 512)
icon_1024 = create_app_icon_png(1024, 1024)

with open(os.path.join(root, "app_icon_512.png"), "wb") as f:
    f.write(icon_512)
with open(os.path.join(root, "app_icon_1024.png"), "wb") as f:
    f.write(icon_1024)

print("Generated app_icon_512.png and app_icon_1024.png successfully!")
