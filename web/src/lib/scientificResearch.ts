export interface ScientificStudy {
  id: string;
  title: string;
  authors: string;
  journal: string;
  year: string;
  abstract: string;
  url: string;
}

interface EuropePmcResult {
  id?: string;
  source?: string;
  title?: string;
  authorString?: string;
  journalTitle?: string;
  journalInfo?: {
    journal?: {
      title?: string;
    };
    yearOfPublication?: string;
  };
  pubYear?: string;
  firstPublicationDate?: string;
  abstractText?: string;
  doi?: string;
}

interface EuropePmcResponse {
  resultList?: {
    result?: EuropePmcResult[];
  };
}

const EUROPE_PMC_ENDPOINT = 'https://www.ebi.ac.uk/europepmc/webservices/rest/search';

const cleanText = (value: string) =>
  value
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export async function searchScientificStudies(query: string): Promise<ScientificStudy[]> {
  const searchTerm = query
    .trim()
    .replace(/[^\w\sÀ-ÿ-]/g, ' ')
    .replace(/\s+/g, ' ')
    .slice(0, 120);
  if (!searchTerm) throw new Error('Digite um alimento ou tema para pesquisar estudos.');

  const params = new URLSearchParams({
    query: `TITLE_ABS:"${searchTerm}" AND (nutrition OR diet OR food OR exercise)`,
    format: 'json',
    pageSize: '8',
    resultType: 'core'
  });
  const response = await fetch(`${EUROPE_PMC_ENDPOINT}?${params.toString()}`, {
    headers: { Accept: 'application/json' }
  });
  if (!response.ok) {
    throw new Error(`A busca no Europe PMC falhou (HTTP ${response.status}).`);
  }

  const payload = (await response.json()) as EuropePmcResponse;
  return (payload.resultList?.result || [])
    .filter((result) => Boolean(result.title && result.id))
    .map((result) => {
      const source = result.source || 'MED';
      const id = result.id || '';
      return {
        id: `${source}:${id}`,
        title: cleanText(result.title || 'Estudo sem título'),
        authors: cleanText(result.authorString || 'Autores não informados'),
        journal: cleanText(
          result.journalTitle || result.journalInfo?.journal?.title || 'Periódico não informado'
        ),
        year:
          result.pubYear ||
          result.journalInfo?.yearOfPublication ||
          result.firstPublicationDate?.slice(0, 4) ||
          'Ano não informado',
        abstract: cleanText(result.abstractText || 'Resumo não disponível no registro.'),
        url: result.doi
          ? `https://doi.org/${encodeURI(result.doi)}`
          : `https://europepmc.org/article/${encodeURIComponent(source)}/${encodeURIComponent(id)}`
      };
    });
}
