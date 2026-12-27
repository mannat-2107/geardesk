import { useState } from 'react';
import CategoryIcon from './CategoryIcon.jsx';

export default function GearImage({ imageUrl, category }) {
  const [failed, setFailed] = useState(false);

  return (
    <div className={`gear-image${!imageUrl || failed ? ' gear-image--fallback' : ''}`} aria-hidden="true">
      {imageUrl && !failed
        ? <img src={imageUrl} alt="" onError={() => setFailed(true)} />
        : <CategoryIcon category={category} size={38} />}
    </div>
  );
}
