import type {
  PaymentProvider,
  CreatePreferenceInput,
  CreatePreferenceResult,
  PaymentVerificationResult,
} from "./types";
import { buildOrderPixCode } from "./pix-direct";

// Pix direto na chave da loja — sem gateway. O código Pix é gerado pelo
// próprio site; quem confirma o pagamento é um admin, analisando o
// comprovante que o cliente envia na página de pagamento.
export const pixDirectProvider: PaymentProvider = {
  name: "pix_direto",

  async createPreference(input: CreatePreferenceInput): Promise<CreatePreferenceResult> {
    const pixCode = await buildOrderPixCode(input.orderNumber, input.total);
    return {
      checkoutUrl: `/pagamento/${input.orderId}`,
      externalId: `pix_direto_${input.orderNumber}`,
      pixCode: pixCode ?? undefined,
    };
  },

  // Nunca confirma sozinho: a aprovação é manual, pelo comprovante.
  async verifyPayment(): Promise<PaymentVerificationResult> {
    return { status: "pending" };
  },
};
