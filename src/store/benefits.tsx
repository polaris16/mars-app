import { createContext, useContext, useEffect, useState, type PropsWithChildren } from 'react';

import {
  demoEnterpriseGroup, demoServiceCode, enterpriseBenefits, fetchBenefitPlans, loadDemoBinding, saveDemoBinding,
} from '@/services/benefits';
import { redirectToError } from '@/utils/redirect-to-error';

type BenefitsProps = { accountId: string; authenticated: boolean };

function useBenefitsState({ accountId, authenticated }: BenefitsProps) {
  const [groups, setGroups] = useState<ReturnType<typeof enterpriseBenefits>[]>([]);
  const [loading, setLoading] = useState(authenticated);
  const [hasBinding, setHasBinding] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    void loadDemoBinding(accountId)
      .then(bound => { if (active) setHasBinding(bound); })
      .catch(() => { if (active) redirectToError(); });
    return () => { active = false; };
  }, [accountId]);

  useEffect(() => {
    if (!authenticated) return;
    let active = true;
    async function load() {
      for (let page = 1; active; page++) {
        const response = await fetchBenefitPlans(page);
        if (!active) return;
        const next = response.items.map(enterpriseBenefits);
        setGroups(current => [...current, ...next]);
        if (!next.length || page * response.page_size >= response.total) break;
      }
    }
    void load()
      .catch(() => { if (active) redirectToError(); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [authenticated]);

  function bindServiceCode(code: string) {
    if (code.trim().toUpperCase() !== demoServiceCode) return '服务码无效，请检查后重试。';
    if (hasBinding) return '该服务码已绑定。';
    saveDemoBinding(accountId);
    setHasBinding(true);
    return '';
  }

  return {
    groups: hasBinding ? [demoEnterpriseGroup, ...groups] : groups,
    loading: loading || hasBinding === null,
    bindingLoaded: hasBinding !== null,
    authenticated,
    bindServiceCode,
  };
}

const BenefitsContext = createContext<ReturnType<typeof useBenefitsState> | null>(null);

export function BenefitsProvider({ children, ...props }: PropsWithChildren<BenefitsProps>) {
  const value = useBenefitsState(props);
  return <BenefitsContext.Provider value={value}>{children}</BenefitsContext.Provider>;
}

export function useBenefits() {
  const value = useContext(BenefitsContext);
  if (!value) throw new Error('Benefit screens require BenefitsProvider.');
  return value;
}
