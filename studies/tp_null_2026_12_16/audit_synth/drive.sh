#!/bin/sh
# usage: drive.sh <q> <seed>  -> generates a world, runs the unmodified run.py x3 and report.py, writes /tmp/synth_out/rep_q<q>_s<seed>.txt
q=$1; s=$2; R=/tmp/synth_root_q${q}_s${s}; O=/tmp/synth_out
mkdir -p $R/lab
for f in scene21.py scene24.py tp11.py live.py engine_market.py; do cp /tmp/audit/dr-idr/lab/$f $R/lab/; done
unshare -rn python3 -I /tmp/synth_scripts/gen.py $R $q $s > $O/gen_q${q}_s${s}.log 2>&1
for i in NQ ES YM; do
  unshare -rn python3 -I /tmp/audit/dr-idr/studies/tp_null_2026_12_16/run.py $R $i RDR $O/w_q${q}_s${s}_$i.json > $O/log_q${q}_s${s}_$i.txt 2>&1 &
done
wait
unshare -rn python3 -I /tmp/audit/dr-idr/studies/tp_null_2026_12_16/report.py $O/w_q${q}_s${s}_NQ.json $O/w_q${q}_s${s}_ES.json $O/w_q${q}_s${s}_YM.json > $O/rep_q${q}_s${s}.txt 2>&1
cp $R/truth.json $O/truth_q${q}_s${s}.json
