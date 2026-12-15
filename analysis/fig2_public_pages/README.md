# Fig. 2: public pages (revision, Reviewer A point 7)

Screenshots of the donor tracking and parcel verification pages on the three-organization network
(AND(Org1, Org2, Org3), lifecycle policy ALL) with synthetic data, taken on 15 December 2026. The public
page shows the date of receipt only and no place of handover (default; `PUBLIK_RINCI=1` restores detail).

1. `ORGS=3 FABRIC_HOME=... bash network/native/jaringan-native.sh semua`
2. In `app/`: `LEDGER_MODE=fabric FABRIC_CONFIG=config/fabric-3org.json TEST_NETWORK_DIR=$HOME/kurbanchain-native HMAC_SECRET=$(openssl rand -hex 32) node server.js --fabric`
3. `node seed_demo.js` (one goat, program window around the current time, two parcels received)
4. `node screenshot.js` (360 px viewport, 2x; prints card positions), then `python3 compose.py`
