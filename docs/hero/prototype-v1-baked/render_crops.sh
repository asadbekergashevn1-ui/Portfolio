#!/bin/bash
# head crops for the cursor: only the head region (BORDER) is rendered per pose; the page lays
# them over the full base frame (f_y0_p0) with a feathered edge. Lamps stay as in the base.
cd /tmp/claude-0/-home-user/7a5c353f-b47a-565a-bcb5-d56bc95a241d/scratchpad
C="SMOKE=/tmp/claude-0/-home-user/7a5c353f-b47a-565a-bcb5-d56bc95a241d/scratchpad/bk/smoke/x/826f99d0-8b52-4380-a669-e9a5640b999e.blend WALLS=/tmp/claude-0/-home-user/7a5c353f-b47a-565a-bcb5-d56bc95a241d/scratchpad/bk/wall/wall_1k.blend GLASSES=/tmp/claude-0/-home-user/7a5c353f-b47a-565a-bcb5-d56bc95a241d/scratchpad/bk/files/aviator.blend OUTFIT=black HEAD_TOP=0.74 BOTTOM_UP=0.2 SMOKE_SINK=0.12 LIGHTS=1 BACK=wash WASH_RGB=0.2,0.4,1.0 BACK_E=250 SMOKE_D=3 SMOKE_LIGHT=40 SMOKE_K=0.035 RES=1600 SAMPLES=24 BORDER=0.34,0.66,0.20,0.78"
i=0
for p in 0 6.5 13 3.25 9.75; do for y in -8 8; do
  n="c_y${y}_p${p}"
  [ -f /tmp/claude-0/-home-user/7a5c353f-b47a-565a-bcb5-d56bc95a241d/scratchpad/crops/$n.png ] && continue
  env $C HEAD_YAW=$y HEAD_PITCH=$p ./bpyenv/bin/python blender/boy_in_studio.py /tmp/claude-0/-home-user/7a5c353f-b47a-565a-bcb5-d56bc95a241d/scratchpad/bk/files/boy.blend /tmp/claude-0/-home-user/7a5c353f-b47a-565a-bcb5-d56bc95a241d/scratchpad/crops/$n.png > /tmp/claude-0/-home-user/7a5c353f-b47a-565a-bcb5-d56bc95a241d/scratchpad/crops/$n.log 2>&1 &
  i=$((i+1)); if [ $((i % 2)) -eq 0 ]; then wait; fi
done; done
wait
echo DONE
