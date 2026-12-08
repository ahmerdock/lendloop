import { THEME_STORAGE_KEY } from "@/constants";

// Runs before React hydrates so the page never flashes the wrong theme. Uses the saved
// choice, otherwise the operating system preference.
const script = `(function(){try{var t=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});if(t!=="light"&&t!=="dark"){t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.classList.toggle("dark",t==="dark")}catch(e){}})();`;

const ThemeScript = () => {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
};

export default ThemeScript;
