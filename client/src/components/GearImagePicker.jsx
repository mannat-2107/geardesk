import CategoryIcon from './CategoryIcon.jsx';

const gearImages = [
  { url: '/gear/camera.svg', label: 'Camera' },
  { url: '/gear/tripod.svg', label: 'Tripod' },
  { url: '/gear/tablet.svg', label: 'Tablet' },
  { url: '/gear/projector.svg', label: 'Projector' },
  { url: '/gear/recorder.svg', label: 'Recorder' },
  { url: '/gear/electronics.svg', label: 'Electronics kit' },
];

export default function GearImagePicker({ name, value, defaultValue = '', onChange }) {
  const isControlled = value !== undefined;
  const selectedValue = isControlled ? value : defaultValue;

  return (
    <fieldset className="gear-image-picker">
      <legend>Gear image</legend>
      <div className="gear-image-options">
        <label className={`gear-image-option${selectedValue === '' ? ' selected' : ''}`}>
          <input
            type="radio"
            name={name}
            value=""
            checked={isControlled ? value === '' : undefined}
            defaultChecked={isControlled ? undefined : defaultValue === ''}
            onChange={(event) => onChange?.(event.target.value)}
          />
          <span className="gear-image-option-preview"><CategoryIcon category="Equipment" size={28} /></span>
          <span>No image</span>
        </label>
        {gearImages.map(({ url, label }) => (
          <label className={`gear-image-option${selectedValue === url ? ' selected' : ''}`} key={url}>
            <input
              type="radio"
              name={name}
              value={url}
              checked={isControlled ? value === url : undefined}
              defaultChecked={isControlled ? undefined : defaultValue === url}
              onChange={(event) => onChange?.(event.target.value)}
            />
            <span className="gear-image-option-preview">
              <img src={url} alt="" />
            </span>
            <span>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
