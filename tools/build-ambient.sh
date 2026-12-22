#!/bin/bash
# Prepares the CC0 field recordings listed in CREDITS.md: trim, remove rumble, level-match to about -25 LUFS, encode.
# usage: build-ambient.sh <dir with freesound originals as ID.ogg>
S=$1; O=$(cd "$(dirname "$0")/.." && pwd)/audio/ambient
enc(){ # name file start length filters
  local I=$(ffmpeg -hide_banner -ss $3 -t $4 -i "$S/$2.ogg" -af "$5,ebur128" -f null - 2>&1 | awk '/^ +I:/{v=$2} END{print v}')
  local G=$(awk "BEGIN{print -25-($I)}")
  ffmpeg -v error -y -ss $3 -t $4 -i "$S/$2.ogg" -af "$5,volume=${G}dB,alimiter=limit=0.7:level=false:attack=2:release=60" -ar 44100 -ac 2 -c:a libmp3lame -b:a 112k "$O/$1.mp3"; echo "$1 was $I LUFS"; }
enc rain 416227 2 60 "highpass=f=140,lowpass=f=13000" &
enc ocean 610325 5 78 "highpass=f=45" &
enc forest 396338 20 75 "highpass=f=420:p=2,highpass=f=300" &
enc stream 165340 6 66 "highpass=f=130" &
enc fire 580920 25 70 "highpass=f=110:p=2,equalizer=f=160:t=q:w=1:g=-5" &
enc wind w579250 36 72 "highpass=f=90" &
enc garden 107226 2 38 "highpass=f=170" &
wait
strike(){ ffmpeg -v error -y -ss $3 -t $4 -i "$S/$2.ogg" -af "highpass=f=${6:-50},lowpass=f=6000,afade=t=in:d=0.004,afade=t=out:st=$(($4-9)):d=9:curve=qsin,volume=$5dB,alimiter=limit=0.8:level=false" -ar 44100 -ac 1 -c:a libmp3lame -b:a 80k "$O/$1.mp3"; }
strike bowl-low 518705 8.20 26 -3
strike bowl-high 727511 69.86 20 17 200
