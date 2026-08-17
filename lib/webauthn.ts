import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type AuthenticatorTransportFuture,
  type RegistrationResponseJSON,
  type WebAuthnCredential,
} from "@simplewebauthn/server";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

export function getWebAuthnConfig() {
  return {
    rpID: requireEnv("WEBAUTHN_RP_ID"),
    rpName: process.env.WEBAUTHN_RP_NAME || "LiveList",
    origin: requireEnv("WEBAUTHN_ORIGIN"),
  };
}

export type ExcludeOrAllowCredential = {
  id: string;
  transports?: AuthenticatorTransportFuture[];
};

export async function buildRegistrationOptions(params: {
  userId: string;
  username: string;
  excludeCredentials?: ExcludeOrAllowCredential[];
}) {
  const { rpID, rpName } = getWebAuthnConfig();
  return generateRegistrationOptions({
    rpID,
    rpName,
    userID: new TextEncoder().encode(params.userId),
    userName: params.username,
    excludeCredentials: params.excludeCredentials,
    authenticatorSelection: {
      residentKey: "required",
      userVerification: "preferred",
    },
  });
}

export async function verifyRegistrationCeremony(params: {
  response: RegistrationResponseJSON;
  expectedChallenge: string;
}) {
  const { rpID, origin } = getWebAuthnConfig();
  return verifyRegistrationResponse({
    response: params.response,
    expectedChallenge: params.expectedChallenge,
    expectedOrigin: origin,
    expectedRPID: rpID,
  });
}

export async function buildAuthenticationOptions(params: {
  allowCredentials?: ExcludeOrAllowCredential[];
}) {
  const { rpID } = getWebAuthnConfig();
  return generateAuthenticationOptions({
    rpID,
    allowCredentials: params.allowCredentials,
    userVerification: "preferred",
  });
}

export async function verifyAuthenticationCeremony(params: {
  response: AuthenticationResponseJSON;
  expectedChallenge: string;
  credential: WebAuthnCredential;
}) {
  const { rpID, origin } = getWebAuthnConfig();
  return verifyAuthenticationResponse({
    response: params.response,
    expectedChallenge: params.expectedChallenge,
    expectedOrigin: origin,
    expectedRPID: rpID,
    credential: params.credential,
  });
}
