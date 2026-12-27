export default function Card({ className = '', children, ...props }) {
  return <article {...props} className={`card ${className}`.trim()}>{children}</article>;
}
