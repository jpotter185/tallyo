// A paper crane, drawn for this app. The folds are shades of the text color, so
// it works in light and dark. It's decoration: always put words next to it.
const OrigamiCrane: React.FC<{ className?: string }> = ({ className = "" }) => (
  <svg
    viewBox="0 0 32 28"
    fill="currentColor"
    aria-hidden="true"
    className={`shrink-0 text-blue-800 dark:text-blue-300 ${className}`}
  >
    {/* Far wing, tail, body, neck, near wing, head */}
    <polygon points="23,1 14.5,18 20.5,18" opacity="0.45" />
    <polygon points="0,7 11.5,18 13.6,22.2" opacity="0.6" />
    <polygon points="11.5,18 20.5,18 16,27" opacity="0.7" />
    <polygon points="20.5,18 18.4,22.2 27,10 25.5,6.5" opacity="0.85" />
    <polygon points="8,0 11.5,18 20.5,18" />
    <polygon points="25.5,6.5 32,12.5 26.4,11" />
  </svg>
);

export default OrigamiCrane;
