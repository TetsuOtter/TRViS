import { useEffect, useState } from 'react';
import { materialIcons } from './materialIcons';
import './third-party-licenses.css';

type License = { id: string; author: string; license: string; resolvedVersion: string; projectUrl?: string; textFile: string };

export function ThirdPartyLicensesDialog({ english, onClose }: { english: boolean; onClose: () => void }) {
  const [licenses, setLicenses] = useState<License[]>([]);
  const [selected, setSelected] = useState<License | null>(null);
  const [licenseText, setLicenseText] = useState('');
  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}licenses/index.json`)
      .then(response => response.json() as Promise<License[]>)
      .then(data => setLicenses(data.sort((a, b) => a.id.toLowerCase().localeCompare(b.id.toLowerCase()))))
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (!selected) { setLicenseText(''); return; }
    fetch(`${import.meta.env.BASE_URL}licenses/${selected.textFile}`)
      .then(response => response.text()).then(setLicenseText).catch(() => setLicenseText(''));
  }, [selected]);
  return <div className="third-party-dialog" role="dialog" aria-modal="true" aria-label={english ? 'Third Party Licenses' : 'サードパーティライセンス'}>
    <header><strong>{english ? 'Third Party Licenses' : 'サードパーティライセンス'}</strong><button type="button" className="web-material-icon" aria-label={english ? 'Close' : '閉じる'} onClick={onClose}>{materialIcons.close}</button></header>
    <div className="third-party-panes">
      <div className="third-party-list" role="listbox" aria-label={english ? 'Licenses' : 'ライセンス一覧'}>{licenses.map(item => <button type="button" role="option" aria-selected={selected?.id === item.id} key={item.id} onClick={() => setSelected(item)}><span>{item.id}</span><small>{item.author}</small></button>)}</div>
      <div className="third-party-detail">{selected && <><h2>{selected.id}</h2><p>{selected.license}</p><pre>{licenseText}</pre></>}</div>
    </div>
  </div>;
}
