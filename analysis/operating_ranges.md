# Operating ranges (JOIV revision, Reviewer A point 10)

Source: `analysis/summary_rounds.csv` (main test v2: 5 runs; read saturation: 3 runs), single VM with
2 vCPU Intel Xeon 2.10 GHz that also ran the Caliper load generator.

## Definitions

- **Send rate**: transactions submitted per second by the load generator; it falls below the target when
  the generator itself runs out of CPU.
- **Throughput**: (successful + failed) transactions divided by the interval from the first submission to
  the last response, as reported by Caliper.
- **Successful throughput** (Eq. 1): successful transactions over the same interval; used for all capacity
  statements.
- **Sustained rate**: the highest tested target at which, in every run, successful throughput was at least
  95% of the target and no transaction failed. **Onset of saturation**: the next tested target, where
  either condition first fails.

## Table

| Transaction | Sustained rate (tps) | Successful TPS (95% CI) | Mean / max latency (s) | Onset of saturation (tps) | Behaviour beyond the onset |
| --- | --- | --- | --- | --- | --- |
| recordContract (write) | 125 | 120.5 ± 0.6 | 0.17 / 2.14 | 150 | Send rate capped at 135–139 tps by the shared host (CPU 87–88%); 130.6–135.1 successful TPS; 0% failed |
| recordReceipt (write) | 100 | 96.7 ± 0.1 | 0.12 / 2.07 | 150 (125 not tested) | Send rate 130.1 tps; 125.7 ± 13.1 successful TPS; 0% failed |
| trackContract, 20 parcels (query) | 200 | 200.0 ± 0.1 | 0.07 / 0.33 | 250 | 250 tps: 249.0 TPS, 0.14% failed; 300–500 tps: 30–54% rejected by the peer (too many requests), 186–208 successful TPS, mean latency 2.3–2.6 s |
| verifyParcel (query) | 400 | 399.9 ± 0.1 | 0.02 / 0.14 | Not reached | Targets of 500–800 tps: the generator sent only 433–440 tps (Caliper at 90–91% of one vCPU); 0% failed, 0.03 s |

At 100 tps the successful throughput of writes is 96.8 rather than 100 TPS because the interval includes the
wait for the last block (batch timeout 2 s). On the 2.30 GHz VM used for the revision experiments (v3), the
write onset moves to about 150 tps (`analysis/v3_organizations.md`).
