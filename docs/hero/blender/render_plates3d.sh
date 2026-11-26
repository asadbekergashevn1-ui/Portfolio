#!/bin/bash
# NIGHT background plates for the live 3D hero: the dark studio, panelled side walls, a blue
# wash on the back wall, ground smoke, lamp rail + carriages (lamp heads and character are live)
cd $W
C="SMOKE=$W/bk/smoke/x/826f99d0-8b52-4380-a669-e9a5640b999e.blend WALLS=$W/bk/wall/wall_1k.blend GLASSES=$W/bk/files/aviator.blend OUTFIT=black HEAD_TOP=0.74 BOTTOM_UP=0.2 SMOKE_SINK=0.12 LIGHTS=1 BACK=wash WASH_RGB=0.2,0.4,1.0 BACK_E=250 PRE_RENDER=$W/blender/export3d.py MODE3D=plate RES=1920"
env $C SAMPLES=40 SMOKE_D=3 SMOKE_LIGHT=40 SMOKE_K=0.035 ./bpyenv/bin/python blender/boy_in_studio.py $W/bk/files/boy.blend $W/renders/bg_light.png > $W/renders/bg_light.log 2>&1 &
env $C SAMPLES=32 SMOKE_D=5 SMOKE_LIGHT=60 SMOKE_K=0.14 SMOKE_BACK=0.8 SMOKE_SINK=-0.1 ./bpyenv/bin/python blender/boy_in_studio.py $W/bk/files/boy.blend $W/renders/bg_heavy.png > $W/renders/bg_heavy.log 2>&1 &
wait
echo DONE
