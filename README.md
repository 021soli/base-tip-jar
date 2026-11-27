# Base Tip Jar

A tip jar on [Base](https://base.org). Anyone can send ETH with an optional short note. The ETH is held by a smart contract that only the owner can withdraw from. It includes the contract, tests, a deploy script and a one-file web page.

| Part | What it is |
|------|------------|
| [`contracts/TipJar.sol`](contracts/TipJar.sol) | The smart contract |
| [`test/TipJar.test.js`](test/TipJar.test.js) | 13 Hardhat tests |
| [`scripts/deploy.js`](scripts/deploy.js) | Deploys to Base Sepolia or Base Mainnet |
| [`frontend/index.html`](frontend/index.html) | A single page to tip, see recent tips, and withdraw (no build step) |

## How the contract works

- `tip(note)` is `payable`. The note is optional and at most 100 **bytes**. The tip must be at least `minTip` and more than zero.
- A plain ETH transfer to the contract also counts as a tip, with no note.
- Every tip emits `Tipped(from, amount, note)`, so apps can list who tipped without storing it onchain.
- It records `totalTipped`, `tipCount` and `tippedBy[address]`. `stats()` returns the totals and the current balance in one call.
- `withdraw()` sends the whole balance to the owner. Only the owner can call it.
- `setMinTip(amount)` lets the owner change the minimum.
- Ownership uses OpenZeppelin `Ownable2Step`: the new owner must accept, so a typo cannot hand the jar to the wrong address.
- `renounceOwnership()` is disabled. Renouncing would lock the jar's ETH forever.

Things to know:
- Tips are public and permanent. Anyone can read them on the explorer.
- If the owner is a contract that cannot receive ETH, `withdraw()` reverts. Use a normal wallet (or a contract that accepts ETH) as owner.
- Anyone can also send ETH to a contract with `selfdestruct`-style tricks that bypass `tip()`. Such ETH shows in the balance but not in `totalTipped`. That is harmless here.

## Quick start

```bash
npm install
cp .env.example .env      # add PRIVATE_KEY (a throwaway wallet) and optionally BASESCAN_API_KEY
npm test
```

## Deploy

1. Optional: change `MIN_TIP` in `scripts/deploy.js`.
2. Get free test ETH from a Base Sepolia faucet, then:

```bash
npm run deploy:sepolia
```

3. The script prints the **contract address**, the **deploy block number** and the `verify` command. Run the verify command so the source is public on BaseScan.
4. Open `frontend/index.html` and set `CONTRACT_ADDRESS` and `START_BLOCK` (the deploy block) at the top of the script.
5. Host the page (for example with GitHub Pages) or open the file locally.
6. When you are happy, deploy to Base Mainnet with `npm run deploy:base` and set `NETWORK = 'base'` in the page.

## The web page

- Shows the totals: all-time tipped, number of tips, and what is in the jar now.
- Amount presets plus a custom amount, and an optional note with a byte counter.
- Finds wallets with EIP-6963 and switches to the right Base network (adding it if needed).
- Does a dry run before sending, so you see "That tip is too small. The minimum is 0.0001 ETH." instead of a raw wallet error.
- Lists recent tips by reading `Tipped` events from a public RPC in block chunks, starting at `START_BLOCK`. Public RPCs limit the log range, so it searches back a limited number of blocks and tells you when older tips are only on the explorer.
- Shows notes as plain text, so a note like `<img onerror=...>` can never run code.
- When the connected wallet is the contract owner, an owner card with a **Withdraw** button appears.
- Optional: set `BUILDER_CODE` at the top of the script to add [Base Builder Code](https://docs.base.org/specifications/builder-codes/overview) attribution to your transactions.

## Testing notes

The contract tests cover tips with and without notes, the minimum and zero amounts, note length, owner-only functions, withdrawing, the disabled renounce, the two-step ownership handover, and a failing withdraw when the owner cannot receive ETH. The page was also tested end to end against a local Hardhat node with a mock wallet: preset and custom amounts, the below-minimum message, sending a tip, the list and totals updating, the owner-only withdraw, and the empty-jar message.

## Ideas to extend it

- Show Basenames instead of short addresses.
- Accept an ERC-20 such as USDC.
- Add a "top tippers" view built from the `Tipped` events.
- Split tips between several recipients.

## License

[MIT](LICENSE)
