module.exports = ({ config }) => {
  const variant = process.env.APP_VARIANT;

  if (!["admin", "customer"].includes(variant)) {
    throw new Error(
      'APP_VARIANT must be set to "admin" or "customer"'
    );
  }

  const isAdmin = variant === "admin";

  return {
    ...config,
    name: isAdmin ? "Mama Gul Admin" : "Mama Gul Customer",
    scheme: isAdmin ? "mamagul-admin" : "mamagul-customer",
    android: {
      ...config.android,
      package: isAdmin
        ? "com.mamagul.communication"
        : "com.mamagul.communication.customer",
      googleServicesFile: isAdmin
        ? "./google-services.json"
        : "./google-services.customer.json"
    },
    extra: {
      ...config.extra,
      appVariant: variant
    }
  };
};
