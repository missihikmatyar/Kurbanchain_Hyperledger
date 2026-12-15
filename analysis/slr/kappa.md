# Inter-rater agreement, technical-evidence scores

Rater 2 file: `rater2_ai.csv`. Studies scored by both raters: 28; pairs: 168.

| Dimension | Agreement | Cohen's kappa | Linear weighted kappa |
| --- | --- | --- | --- |
| T1_architecture | 54% | 0.16 | 0.27 |
| T2_validation | 100% | 1.00 | 1.00 |
| T3_security | 86% | 0.36 | 0.44 |
| T4_performance | 93% | 0.80 | 0.85 |
| T5_reproducibility | 93% | 0.76 | 0.80 |
| T6_deployment | 93% | 0.87 | 0.89 |
| **Pooled** | 86% | 0.76 (0.67–0.83) | 0.79 (0.71–0.85) |

Intervals: 95% bootstrap over studies. n/a: kappa undefined because both raters gave one value only.

Disagreements to resolve by discussion: 23.

- **A1**: T1_architecture rater 1 = 0.5, rater 2 = 1
  - rater 1: HARA PoA chain at one slaughterhouse; observations only; data on request
  - rater 2: HARA Ledger consortium chain (Ethereum-based, PoA) and smart-contract module named; run at a slaughterhouse; qualitative case description, no metrics or threat model; data on request
- **A2**: T1_architecture rater 1 = 0.5, rater 2 = 1; T5_reproducibility rater 1 = 0, rater 2 = 0.5; T6_deployment rater 1 = 0, rater 2 = 0.5
  - rater 1: Avalanche recommended; 3 interviews; vendor TPS figures only
  - rater 2: Avalanche recommended, RFID/API gateway/smart contracts/IPFS named; literature review plus interviews with MUI, retailer and slaughterhouse; vendor figures only; no prototype run
- **A3**: T1_architecture rater 1 = 0, rater 2 = 0.5
  - rater 1: 46 black-box test cases; platform not stated in abstract
  - rater 2: Abstract only: blockchain-based system for a chicken slaughterhouse, platform not named; 46 black-box test cases
- **A5**: T1_architecture rater 1 = 0.5, rater 2 = 1
  - rater 1: Ethereum/IPFS; survey n=69 convenience, no reliability test
  - rater 2: Ethereum 2.0 with IBFT, use-case specs and CowID data model; survey n=69 without reliability; scalability claim without numbers; not deployed
- **A6**: T3_security rater 1 = 0.5, rater 2 = 0; T6_deployment rater 1 = 0, rater 2 = 0.5
  - rater 1: Custom Python PoS chain; Nmap/Nessus scans; uptime claim only
  - rater 2: Abstract only: blockchain and AI halal traceability, no platform or consensus named; sandbox test with a local supermarket; no code link
- **A7**: T3_security rater 1 = 0, rater 2 = 0.5
  - rater 1: Fabric 1.4.3, Raft, 3 channels; Caliper 15.8-21.7 TPS invoke; data on request
  - rater 2: Fabric 1.4.3 with Raft and named chaincode functions; Caliper benchmark with setup, invoke 15.8-21.7 TPS, query 31-48.5 TPS; validity tests without threat model; data on request; simulation only
- **A8**: T1_architecture rater 1 = 0.5, rater 2 = 1; T4_performance rater 1 = 0, rater 2 = 0.5
  - rater 1: Consortium framework; meat shop case, questionnaire reliability r=0.741; system dynamics
  - rater 2: Consortium chain with permissioned voting consensus, smart contracts, oracles and DFD; Powersim simulation; questionnaire reliability without n; interviews with a meat shop, not operating
- **A10**: T3_security rater 1 = 1, rater 2 = 0.5
  - rater 1: Fabric 2.5, 3 orgs; Caliper ~275 TPS write; threat model + tamper injection; supplementary code
  - rater 2: Fabric 2.5 with Raft and named chaincode; Caliper 50-300 TPS, about 275 write TPS; tamper-detection test but other threats untested; supplementary code and scripts; laboratory prototype
- **A12**: T1_architecture rater 1 = 0, rater 2 = 0.5
  - rater 1: Design science; consumer focus groups; built with Australian producers
  - rater 2: Abstract only: design-science prototype built with Australian producers and processors; consumer focus groups; no platform named, no measurements
- **A13**: T4_performance rater 1 = 0, rater 2 = 0.5
  - rater 1: Multisignature on STN PoA; live shipment of 92 cattle, ~6000 records
  - rater 2: Abstract only: multisignature on Smart Trade Networks PoA; real shipment of 92 cattle with about 6000 data points; no throughput, latency or cost figures
- **A15**: T1_architecture rater 1 = 0, rater 2 = 0.5
  - rater 1: Sidoarjo slaughterhouse case; interviews, n not stated
  - rater 2: Abstract only: livestock blockchain system in Indonesia, no platform named; interviews with slaughterhouse heads, breeders and wholesalers without n
- **A16**: T5_reproducibility rater 1 = 0.5, rater 2 = 0
  - rater 1: Fabric via GoLedger on 4 VMs; tested with six actors, no metrics
  - rater 2: Fabric via GoFabric on four cloud VMs with RFID/IoT/ERP/QR; evaluation with six supply-chain actors in a controlled environment, no metrics; generic security claims; contradictory data statement
- **B3**: T1_architecture rater 1 = 0.5, rater 2 = 1
  - rater 1: Ethereum MVP on localhost; 5 test tasks
  - rater 2: Ethereum with Remix/Truffle/Ganache, PoW/PoA testnets and named functions; five informal test cases; MVP on localhost
- **B7**: T1_architecture rater 1 = 1, rater 2 = 0.5
  - rater 1: Fabric, 9 data attributes, 8 Go chaincode functions; demonstration only
  - rater 2: Fabric on Ubuntu VM with Go chaincode, LevelDB and named functions, consensus not specified; demonstration only; no security, code or deployment
- **C1**: T1_architecture rater 1 = 0, rater 2 = 0.5
  - rater 1: Waqf web/Android app; platform not stated; approved by BWI
  - rater 2: Generic blockchain with web and Android front ends, no platform named; black-box checklists and expert feasibility scores; approved by BWI but not live
- **C2**: T1_architecture rater 1 = 0.5, rater 2 = 1
  - rater 1: iBantu PoA tokens with BMH; work in progress; 2 experts
  - rater 2: PoA on an Ethereum-compatible chain with ERC20 tokens, multisig and Wakalah contract; two expert interviews; iBantu-Hidayatullah case described as an aim, no transaction evidence
- **C8**: T1_architecture rater 1 = 0, rater 2 = 0.5
  - rater 1: Governance framework; Finterra case from public sources; pilots since 2019
  - rater 2: Framework applied to Finterra WAQF Chain (private permissioned, consensus not named); single case application from secondary sources; no tests or numbers
- **C9**: T3_security rater 1 = 0, rater 2 = 0.5
  - rater 1: Consortium cash-waqf model; no validation by design
  - rater 2: Permissioned consortium model with three layers and smart-contract functions, no platform; no validation; qualitative discussion of credential, insider and contract risks
- **C10**: T1_architecture rater 1 = 0, rater 2 = 0.5
  - rater 1: Blockchain-AI framework, theoretical
  - rater 2: Conceptual Blockchain-AI framework, no platform or schema; no validation; cited rather than measured figures

Pooled result: Cohen's κ = 0.76 (95% CI 0.67–0.83), linear weighted κ = 0.79, over 168 paired ratings of 28 studies.
