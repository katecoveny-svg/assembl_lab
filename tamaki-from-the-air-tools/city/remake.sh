#!/bin/bash
# after the buildings change: lay them out as the page will, trace their light, and hand both over
cd /tmp/city && cp town2.bin out/town.bin && node lay.mjs && ./vis2 $(($(stat -c %s pos.f32)/12)) && python3 fillvis.py | tail -2 && cp out/{town,light}.bin /home/claude/assembl_lab/tamaki-from-the-air/city/data/
