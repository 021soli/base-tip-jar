const { expect } = require('chai');
const { ethers } = require('hardhat');

describe('TipJar', () => {
  let jar, owner, alice, bob;
  const MIN = ethers.parseEther('0.001');

  beforeEach(async () => {
    [owner, alice, bob] = await ethers.getSigners();
    jar = await (await ethers.getContractFactory('TipJar')).deploy(owner.address, MIN);
  });

  it('starts empty with the configured minimum', async () => {
    expect(await jar.minTip()).to.equal(MIN);
    const [total, count, balance] = await jar.stats();
    expect([total, count, balance]).to.deep.equal([0n, 0n, 0n]);
  });

  it('accepts a tip with a note and records it', async () => {
    const amount = ethers.parseEther('0.01');
    await expect(jar.connect(alice).tip('Great work!', { value: amount }))
      .to.emit(jar, 'Tipped').withArgs(alice.address, amount, 'Great work!');
    expect(await jar.tippedBy(alice.address)).to.equal(amount);
    const [total, count, balance] = await jar.stats();
    expect([total, count, balance]).to.deep.equal([amount, 1n, amount]);
  });

  it('treats a plain ETH transfer as a tip with no note', async () => {
    await expect(alice.sendTransaction({ to: await jar.getAddress(), value: MIN }))
      .to.emit(jar, 'Tipped').withArgs(alice.address, MIN, '');
    expect(await jar.tipCount()).to.equal(1n);
  });

  it('adds up several tips from the same address', async () => {
    await jar.connect(alice).tip('', { value: MIN });
    await jar.connect(alice).tip('', { value: MIN * 2n });
    expect(await jar.tippedBy(alice.address)).to.equal(MIN * 3n);
    expect(await jar.tipCount()).to.equal(2n);
  });

  it('rejects tips below the minimum and zero tips', async () => {
    await expect(jar.connect(alice).tip('hi', { value: MIN - 1n }))
      .to.be.revertedWithCustomError(jar, 'TipTooSmall').withArgs(MIN - 1n, MIN);
    await expect(jar.connect(alice).tip('hi'))
      .to.be.revertedWithCustomError(jar, 'TipTooSmall');
    await expect(alice.sendTransaction({ to: await jar.getAddress(), value: 1n }))
      .to.be.revertedWithCustomError(jar, 'TipTooSmall');
  });

  it('rejects any tip when the minimum is zero and the value is zero', async () => {
    await jar.setMinTip(0);
    await expect(jar.connect(alice).tip('free?')).to.be.revertedWithCustomError(jar, 'TipTooSmall');
    await jar.connect(alice).tip('tiny', { value: 1n });
  });

  it('limits notes to 100 bytes', async () => {
    await jar.connect(alice).tip('a'.repeat(100), { value: MIN });
    await expect(jar.connect(alice).tip('a'.repeat(101), { value: MIN }))
      .to.be.revertedWithCustomError(jar, 'NoteTooLong').withArgs(101n, 100n);
  });

  it('lets only the owner change the minimum', async () => {
    await expect(jar.connect(alice).setMinTip(1n)).to.be.revertedWithCustomError(jar, 'OwnableUnauthorizedAccount');
    await expect(jar.setMinTip(5n)).to.emit(jar, 'MinTipChanged').withArgs(5n);
    expect(await jar.minTip()).to.equal(5n);
  });

  it('sends the whole balance to the owner on withdraw', async () => {
    await jar.connect(alice).tip('a', { value: MIN });
    await jar.connect(bob).tip('b', { value: MIN * 2n });
    await expect(jar.withdraw()).to.changeEtherBalances([jar, owner], [-MIN * 3n, MIN * 3n]);
    const [total, count, balance] = await jar.stats();
    expect(total).to.equal(MIN * 3n);   // all-time total is kept
    expect(count).to.equal(2n);
    expect(balance).to.equal(0n);
  });

  it('blocks withdraw for non-owners and for an empty jar', async () => {
    await jar.connect(alice).tip('a', { value: MIN });
    await expect(jar.connect(alice).withdraw()).to.be.revertedWithCustomError(jar, 'OwnableUnauthorizedAccount');
    await jar.withdraw();
    await expect(jar.withdraw()).to.be.revertedWithCustomError(jar, 'NothingToWithdraw');
  });

  it('cannot renounce ownership', async () => {
    await expect(jar.renounceOwnership()).to.be.revertedWithCustomError(jar, 'RenounceDisabled');
    expect(await jar.owner()).to.equal(owner.address);
  });

  it('moves ownership in two steps, and the new owner can withdraw', async () => {
    await jar.connect(alice).tip('a', { value: MIN });
    await jar.transferOwnership(bob.address);
    expect(await jar.owner()).to.equal(owner.address);                 // not yet
    await expect(jar.connect(alice).acceptOwnership()).to.be.revertedWithCustomError(jar, 'OwnableUnauthorizedAccount');
    await jar.connect(bob).acceptOwnership();
    await expect(jar.connect(bob).withdraw()).to.changeEtherBalances([jar, bob], [-MIN, MIN]);
    await expect(jar.withdraw()).to.be.revertedWithCustomError(jar, 'OwnableUnauthorizedAccount');
  });

  it('reverts the withdraw if the owner cannot receive ETH', async () => {
    const Rejecter = await ethers.getContractFactory('RejectEther');
    const rejecter = await Rejecter.deploy();
    const stuckJar = await (await ethers.getContractFactory('TipJar')).deploy(await rejecter.getAddress(), MIN);
    await alice.sendTransaction({ to: await stuckJar.getAddress(), value: MIN });
    await expect(rejecter.callWithdraw(await stuckJar.getAddress()))
      .to.be.revertedWithCustomError(stuckJar, 'WithdrawFailed');
  });
});
