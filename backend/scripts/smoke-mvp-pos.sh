#!/usr/bin/env bash
set -euo pipefail
BASE="${BASE:-http://localhost:3000/api/v1}"

login() {
  curl -s -X POST "$BASE/auth/login" \
    -H 'Content-Type: application/json' \
    -d "{\"username\":\"$1\",\"password\":\"$2\"}"
}

echo '=== kasir1 list transactions (limit 3) ==='
K=$(login kasir1 'Kasir123!')
KT=$(echo "$K" | node -e "let s='';process.stdin.on('data',d=>s+=d);process.stdin.on('end',()=>console.log(JSON.parse(s).data.token))")
echo "$K" | node -e "let s='';process.stdin.on('data',d=>s+=d);process.stdin.on('end',()=>{const j=JSON.parse(s);console.log('branch',j.data.user.activeBranchId||j.data.user.branchId)})"
curl -s "$BASE/transactions?limit=3" -H "Authorization: Bearer $KT" | node -e "let s='';process.stdin.on('data',d=>s+=d);process.stdin.on('end',()=>{const j=JSON.parse(s);console.log('ok',j.success,'count',j.data.length,'metaTotal',j.meta.total,'first',j.data[0]&&j.data[0].transactionId)})"

echo '=== kasir1 list BR02 forbidden ==='
curl -s -w '\nHTTP:%{http_code}\n' "$BASE/transactions?branchId=BR02&limit=1" -H "Authorization: Bearer $KT" | tail -3

# Ambil transaksi terbaru milik kasir (tanpa bergantung pada tanggal tertentu).
TXID=$(curl -s "$BASE/transactions?limit=1" -H "Authorization: Bearer $KT" | node -e "let s='';process.stdin.on('data',d=>s+=d);process.stdin.on('end',()=>{const j=JSON.parse(s);console.log(j.data[0]?.transactionId||'')})")

if [ -z "$TXID" ]; then
  echo 'SKIP: tidak ada transaksi untuk diuji detail (jalankan POST /transactions dulu)'
  exit 0
fi

echo "=== kasir detail $TXID ==="
curl -s "$BASE/transactions/$TXID" -H "Authorization: Bearer $KT" | node -e "let s='';process.stdin.on('data',d=>s+=d);process.stdin.on('end',()=>{const j=JSON.parse(s);const d=j.data;console.log('ok',j.success,'net',d.totals.netAmount,'hasTotalCost',d.totals.totalCost!==undefined,'items',d.items.length)})"

echo '=== kasir costs 403 ==='
curl -s -w '\nHTTP:%{http_code}\n' "$BASE/products/costs?limit=1" -H "Authorization: Bearer $KT" | tail -3

echo '=== PATCH kasir BR01 ==='
curl -s -X PATCH "$BASE/auth/active-branch" -H "Authorization: Bearer $KT" -H 'Content-Type: application/json' -d '{"branchId":"BR01"}' | node -e "let s='';process.stdin.on('data',d=>s+=d);process.stdin.on('end',()=>{const j=JSON.parse(s);console.log('ok',j.success,'active',j.data.activeBranchId||j.data.user?.activeBranchId)})"

echo '=== PATCH kasir BR02 forbidden ==='
curl -s -w '\nHTTP:%{http_code}\n' -X PATCH "$BASE/auth/active-branch" -H "Authorization: Bearer $KT" -H 'Content-Type: application/json' -d '{"branchId":"BR02"}' | tail -3

echo '=== admin ==='
A=$(login admin 'Admin123!')
AT=$(echo "$A" | node -e "let s='';process.stdin.on('data',d=>s+=d);process.stdin.on('end',()=>console.log(JSON.parse(s).data.token))")
curl -s "$BASE/products/costs?limit=1" -H "Authorization: Bearer $AT" | node -e "let s='';process.stdin.on('data',d=>s+=d);process.stdin.on('end',()=>{const j=JSON.parse(s);console.log('costs ok',j.success,'rows',j.data.length)})"
curl -s -X PATCH "$BASE/auth/active-branch" -H "Authorization: Bearer $AT" -H 'Content-Type: application/json' -d '{"branchId":"BR02"}' | node -e "let s='';process.stdin.on('data',d=>s+=d);process.stdin.on('end',()=>{const j=JSON.parse(s);console.log('patch BR02',j.success,(j.data.activeBranchId||j.data.user?.activeBranchId))})"
curl -s "$BASE/transactions/$TXID" -H "Authorization: Bearer $AT" | node -e "let s='';process.stdin.on('data',d=>s+=d);process.stdin.on('end',()=>{const j=JSON.parse(s);console.log('admin detail totalCost',j.data.totals.totalCost,'grossProfit',j.data.totals.grossProfit,'lineProfit',j.data.items[0]?.profit)})"

echo '=== admin inventory productId ==='
curl -s "$BASE/inventory?branchId=BR01&productId=ACC-0001" -H "Authorization: Bearer $AT" | node -e "let s='';process.stdin.on('data',d=>s+=d);process.stdin.on('end',()=>{const j=JSON.parse(s);console.log('inventory ok',j.success,'rows',j.data.length,'product',j.data[0]&&j.data[0].productId)})"

echo '=== admin restock drafts from recommendations (BR02) ==='
curl -s -X POST "$BASE/restock-drafts/from-recommendations" -H "Authorization: Bearer $AT" -H 'Content-Type: application/json' -d '{"branchId":"BR02","statusRestock":["Habis"]}' | node -e "let s='';process.stdin.on('data',d=>s+=d);process.stdin.on('end',()=>{const j=JSON.parse(s);console.log('from-rec ok',j.success,'created',j.data.created?.length,'skipped',j.data.skipped?.length)})"

echo '=== kasir restock drafts 403 ==='
curl -s -w '\nHTTP:%{http_code}\n' "$BASE/restock-drafts?limit=1" -H "Authorization: Bearer $KT" | tail -3
