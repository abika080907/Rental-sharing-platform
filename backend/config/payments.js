const mode = String(process.env.PAYMENT_MODE || 'test').trim().toLowerCase();
const securityDeposit = Number(process.env.SECURITY_DEPOSIT_AMOUNT || 0);

if (mode !== 'test') {
  throw new Error('Only PAYMENT_MODE=test is supported until a real payment provider is integrated.');
}
if (!Number.isFinite(securityDeposit) || securityDeposit < 0) {
  throw new Error('SECURITY_DEPOSIT_AMOUNT must be a non-negative number.');
}

module.exports = { mode, securityDeposit };
