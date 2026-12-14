import { useSearchParams } from 'react-router-dom';
import { VueAnnees } from './VueAnnees';
import { VueMaquette } from './VueMaquette';

/**
 * É-03 — academic years (V06, `?vue=annees`) and maquette of the year: formations, UEs, matières (V07, V08).
 */
export function PageMaquette() {
  const [params] = useSearchParams();
  return params.get('vue') === 'annees' ? <VueAnnees /> : <VueMaquette />;
}
