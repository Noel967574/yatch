import { useId, useState } from 'react';

export default function PasswordInput(props) {
  const [visible, setVisible] = useState(false);
  const generatedId = useId();
  const inputId = props.id || generatedId;

  return (
    <span className="password-input">
      <input {...props} id={inputId} type={visible ? 'text' : 'password'} />
      <button
        className="password-toggle"
        type="button"
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        aria-controls={inputId}
        onClick={() => setVisible((current) => !current)}
      >
        {visible ? 'Hide' : 'Show'}
      </button>
    </span>
  );
}
