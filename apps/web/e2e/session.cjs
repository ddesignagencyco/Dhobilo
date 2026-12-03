function customerCookie() {
  const session = {
    accessToken: 'lhci-access-token',
    refreshToken: 'lhci-refresh-token',
    accessExpiresAt: Date.now() + 60 * 60 * 1000,
    user: {
      id: 'lhci-customer',
      name: 'LHCI Customer',
      email: null,
      phone: '+923001234567',
      role: 'CUSTOMER',
      adminRole: null,
      locale: 'EN',
    },
  };

  return `dh_customer_session=${encodeURIComponent(JSON.stringify(session))}`;
}

module.exports = { customerCookie };
