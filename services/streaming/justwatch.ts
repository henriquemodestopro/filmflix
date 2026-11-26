import 'server-only';
import { serverEnv } from '@/lib/env.server';
import type { OffersResult, StreamingProviderService } from '@/types/streaming';

/**
 * Adaptador JustWatch Partner API (https://apis.justwatch.com/docs/api/).
 * O acesso, os endpoints e os campos dependem do contrato comercial firmado com a
 * JustWatch. Enquanto o contrato e a documentação do parceiro não estiverem
 * disponíveis, este adaptador NÃO faz chamadas e retorna `not_configured`, para
 * que o serviço composto use o próximo provedor (TMDB). Ver docs/STREAMING_API_SETUP.md.
 */
const JUSTWATCH_CONTRACT_IMPLEMENTED: boolean = false;

export class JustWatchStreamingService implements StreamingProviderService {
  readonly source = 'justwatch' as const;
  isConfigured() {
    // Mesmo com token, a integração só é habilitada após implementar o mapeamento do contrato.
    return JUSTWATCH_CONTRACT_IMPLEMENTED && Boolean(serverEnv.justwatchToken);
  }
  async getOffers(): Promise<OffersResult> {
    return {
      status: 'not_configured',
      offers: [],
      aggregatorUrl: null,
      source: 'justwatch',
      attribution: 'JustWatch',
      fetchedAt: new Date().toISOString(),
    };
  }
}
