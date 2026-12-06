import Constants from "expo-constants";
import { Redirect } from "expo-router";

export default function Index() {
  const variant = Constants.expoConfig?.extra?.appVariant;

  if (variant === "admin") {
    return <Redirect href="/admin" />;
  }

  if (variant === "customer") {
    return <Redirect href="/customer" />;
  }

  return <Redirect href="/admin" />;
}
