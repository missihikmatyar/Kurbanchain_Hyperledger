## Recipient keys: global HMAC vs per-program HKDF + HMAC (2 org AND, 4 runs in A/B order, paired by run)

| Workload | Rate (tps) | Mode | Successful TPS (95% CI) | Avg latency s (95% CI) | Max latency s | Failed % | Peers CPU % of 1 vCPU | Δ TPS program−global (95% CI) | Δ latency ms (95% CI) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| penerimaan | 100 | global | 96.8 ± 0.0 | 0.105 ± 0.069 | 2.03 | 0.0 | 59.2 |  |  |
| penerimaan | 100 | program | 96.8 ± 0.2 | 0.125 ± 0.094 | 2.04 | 0.0 | 58.5 | -0.05 ± 0.16 | 20.0 ± 85.2 |
| penerimaan | 150 | global | 144.6 ± 9.5 | 0.185 ± 0.072 | 1.33 | 0.0 | 69.0 |  |  |
| penerimaan | 150 | program | 136.2 ± 27.5 | 0.198 ± 0.107 | 1.69 | 0.0 | 69.3 | -8.45 ± 32.31 | 12.5 ± 163.5 |
| cek | 200 | global | 200.0 ± 0.0 | 0.0 ± 0.0 | 0.04 | 0.0 | 25.6 |  |  |
| cek | 200 | program | 200.0 ± 0.0 | 0.0 ± 0.0 | 0.04 | 0.0 | 25.5 | 0.0 ± 0.0 | 0.0 ± 0.0 |
| cek | 400 | global | 400.0 ± 0.1 | 0.005 ± 0.009 | 0.06 | 0.0 | 42.7 |  |  |
| cek | 400 | program | 400.0 ± 0.1 | 0.007 ± 0.008 | 0.1 | 0.0 | 44.8 | 0.0 ± 0.13 | 2.5 ± 8.0 |

## Client-side cost (5 runs × 100000 keys, Node v22.23.5)

| Mode | µs per key (mean ± sd) |
| --- | --- |
| global | 2.39 ± 0.08 |
| program, tanpa cache | 14.94 ± 2.05 |
| program, dengan cache | 2.58 ± 0.18 |
| HKDF saja | 10.22 ± 0.68 |

| Mode | NIKs | Same key in two programs |
| --- | --- | --- |
| global | 10000 | 10000 |
| program | 10000 | 0 |
