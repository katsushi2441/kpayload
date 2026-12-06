#!/bin/bash
# 2日シリーズの回を足したあと /oss/・/saas/・/ai-system/ を作り直して1つずつ配置する（FTP は1本ずつ）
cd /home/kojima/work/kpayload
set -a; . ../aixec/.env; set +a
npx tsx scripts/build-static.ts > outputs/rd_oss_build.log 2>&1; echo "oss build rc=$?"
bash scripts/sync-to-kurage.sh > outputs/rd_sync.log 2>&1; echo "sync rc=$?"
bash scripts/deploy.sh oss > outputs/rd_oss_deploy.log 2>&1; echo "oss deploy rc=$?"
npx tsx scripts/build-saas.ts > outputs/rd_saas_build.log 2>&1; echo "saas build rc=$?"
bash scripts/deploy.sh saas > outputs/rd_saas_deploy.log 2>&1; echo "saas deploy rc=$?"
npx tsx scripts/build-aisystem.ts > outputs/rd_ais_build.log 2>&1; echo "aisystem build rc=$?"
bash scripts/deploy.sh ai-system > outputs/rd_ais_deploy.log 2>&1; echo "ai-system deploy rc=$?"
