# Launch checklist

The realm is **live on Onyx** and seeded with three capsules:

- Realm: https://onyx.testnets.gno.land/r/g15mhhh6zg05lnarruds46u690mpgjfxad0nlzah/someday
- Package: `gno.land/r/g15mhhh6zg05lnarruds46u690mpgjfxad0nlzah/someday`
- Deploy tx: `5YHwT+Gzohxv4RiPt47+EjqHJuQ4dhdjmZl8AVd+aik=`

The remaining steps are below.

## 1. Fund the Onyx deployment wallet — done

Address:

```text
g15mhhh6zg05lnarruds46u690mpgjfxad0nlzah
```

- Open https://faucet.gno.land
- Select **Onyx (onyx-1)**
- Request test GNOT to the address above
- Check it with:

```bash
gnokey query auth/accounts/g15mhhh6zg05lnarruds46u690mpgjfxad0nlzah \
  -remote https://rpc.onyx.testnets.gno.land:443
```

The wallet was created for this testnet submission only. Its recovery phrase is in `~/someday-wallet.txt` (outside the repository). Import it into Adena if you want to use the same account in the web app. Never use this wallet for mainnet funds.

## 2. Deploy and seed — done

From the repository:

```bash
./scripts/deploy.sh someday-onyx
./scripts/seed.sh someday-onyx gno.land/r/g15mhhh6zg05lnarruds46u690mpgjfxad0nlzah/someday
```

The deploy script patches `realm/gnomod.toml`, `realm/someday.gno`, and `web/config.js` to the address namespace. It also runs format, lint, and tests before broadcasting.

## 3. Publish the repo

Arena does not have a GitHub connector, so this part is manual:

```bash
cd /home/user/someday
git init
git add .
git commit -m "Initial Someday realm and web app"
git branch -M main
git remote add origin git@github.com:<your-username>/someday.git
git push -u origin main
```

Then enable **Settings → Pages → GitHub Actions**. The included workflow publishes `web/`.

## 4. Fill the submission links

Update these after deployment:

- `README.md` → Onyx realm link, web app link, demo video
- `docs/SUBMISSION.md` → all three links
- DoraHacks build form → name, logo (`docs/logo.png`), cover (`docs/cover.png`), description, tags, links

## 5. Record the demo

Use `docs/DEMO_SCRIPT.md`. Keep it near two minutes. Show one public letter and one private letter, then the gnoweb state and the gift release. Do not show the recovery phrase.

## 6. Final checks before Dec 18, 01:00 UTC

- [x] Onyx realm opens in gnoweb
- [x] Web app loads live Onyx data in a clean browser profile
- [ ] Adena can seal a capsule on Onyx
- [x] At least one capsule is ready to open for the judge
- [ ] Public repo contains the realm, tests, README, screenshots, and no secrets
- [ ] Demo video is public and needs no login
- [ ] DoraHacks submission is saved and submitted, not left as a draft