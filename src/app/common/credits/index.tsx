import classNames from "classnames";

import styles from "./credits.module.css";

interface Props {
  className?: string;
}

// game-icons.net is CC BY 3.0, which asks for attribution
export default function Credits({ className }: Props) {
  return (
    <footer className={classNames(styles.credits, className)}>
      icons by{" "}
      <a href="https://game-icons.net" target="_blank" rel="noreferrer">
        game-icons.net
      </a>{" "}
      (
      <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">
        cc by 3.0
      </a>
      ) and{" "}
      <a href="https://phosphoricons.com" target="_blank" rel="noreferrer">
        phosphor icons
      </a>
    </footer>
  );
}
