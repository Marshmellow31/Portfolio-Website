import './PayMatrixPreview.css';

const DIR = '/projects/paymatrix/2026-12';

/* Three real screens from the public demo, fanned like phones on a table. */
export default function PayMatrixPreview({ priority = false }) {
  const loading = priority ? 'eager' : 'lazy';
  return (
    <figure className="paymatrix-preview">
      <div className="paymatrix-fan">
        <img src={`${DIR}/group.webp`} alt="paymatrix group screen: the Goa weekend trip with expenses, balances, charts and history" width={780} height={1608} loading={loading} decoding="async" />
        <img src={`${DIR}/home.webp`} alt="paymatrix home screen showing what you owe, who owes you, and your groups" width={780} height={1608} loading={loading} fetchPriority={priority ? 'high' : undefined} decoding="async" />
        <img src={`${DIR}/who-pays-whom.webp`} alt="paymatrix picture of who pays whom, with arrows between four friends" width={780} height={1655} loading={loading} decoding="async" />
      </div>
      <figcaption>paymatrix, December 2026. Fictional demo data.</figcaption>
    </figure>
  );
}
