import { useRef, useState } from 'react';
import Icon from './Icon';

/** Drag & drop / click-to-browse image picker */
export default function ImageDrop({ onFiles, multiple = false, hint = 'PNG, JPG or WEBP · up to 5MB', id = 'image-drop' }) {
  const [over, setOver] = useState(false);
  const input = useRef();

  const handle = (fileList) => {
    const files = Array.from(fileList || []).filter((f) => f.type.startsWith('image/'));
    if (files.length) onFiles(multiple ? files : [files[0]]);
  };

  return (
    <div
      className={`drop ${over ? 'over' : ''}`}
      onClick={() => input.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        handle(e.dataTransfer.files);
      }}
      role="button"
      tabIndex={0}
      id={id}
    >
      <div className="drop__icon">
        <Icon name="upload" />
      </div>
      <div>
        <b>Click to upload</b> or drag & drop {multiple ? 'photos' : 'an image'}
      </div>
      <small>{hint}</small>
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple={multiple}
        hidden
        onChange={(e) => {
          handle(e.target.files);
          e.target.value = '';
        }}
      />
    </div>
  );
}
