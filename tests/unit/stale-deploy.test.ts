import { describe, expect, it } from "vitest";
import { isStaleDeployError } from "@/lib/stale-deploy";

describe("isStaleDeployError", () => {
  it("reconhece a ação do servidor que sumiu com a publicação nova", () => {
    expect(
      isStaleDeployError(
        new Error(
          'Server Action "00009725998624cdfbab235f5a81506625e4be61dd" was not found on the server. Read more: https://nextjs.org/docs/messages/failed-to-find-server-action',
        ),
      ),
    ).toBe(true);
    expect(
      isStaleDeployError(
        new Error('Server Action "abc" não foi encontrada no servidor.'),
      ),
    ).toBe(true);
  });
  it("não confunde com outras falhas de envio", () => {
    expect(isStaleDeployError(new Error("upload_failed_403"))).toBe(false);
    expect(isStaleDeployError(null)).toBe(false);
  });
});
