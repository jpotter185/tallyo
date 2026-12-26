import { ChevronRight } from "lucide-react";
import { Dispatch, SetStateAction } from "react";

interface FooterProps {
  isOpen: boolean;
  setIsOpen: Dispatch<SetStateAction<boolean>>;
}

const Footer: React.FC<FooterProps> = ({ isOpen, setIsOpen }) => {
  return (
    <div className="font-mono px-1 border bg-sky-200 dark:bg-neutral-800 border border-gray-300 dark:border-gray-500">
      <div>Created by Jack Potter</div>
      <div className="flex">
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          aria-expanded={isOpen}
          className="flex min-h-11 items-center space-x-2 pr-2 touch-manipulation"
        >
          <div>Contact</div>
          <ChevronRight
            textAnchor="end"
            className={`w-5 h-5 text-gray-500 transition-transform duration-300 ${
              isOpen ? "rotate-90" : ""
            }`}
          ></ChevronRight>
        </button>
      </div>
      {isOpen && (
        <div className="flex space-x-4 text-blue-800 dark:text-blue-300">
          <div className="hover:underline">
            <a
              href="https://github.com/jpotter185"
              target="_blank"
              className="flex min-h-11 items-center pr-2"
            >
              Github
            </a>
          </div>
          <div className="hover:underline">
            <a
              href="https://www.linkedin.com/in/jack--potter"
              target="_blank"
              className="flex min-h-11 items-center pr-2"
            >
              LinkedIn
            </a>
          </div>
        </div>
      )}
    </div>
  );
};

export default Footer;
