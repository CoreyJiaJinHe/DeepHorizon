import styles from '../VariantCard.module.css';

export interface TabItem {
  id: string;
  label: string;
  active: boolean;
}

interface VariantCardSubNavbarProps {
  tabs: TabItem[];
  activeTab: string;
  onSelectTab: (tabId: string) => void;
}

export function VariantCardSubNavbar({
  tabs,
  activeTab,
  onSelectTab,
}: VariantCardSubNavbarProps) {
  if (tabs.length === 0) return null;

  return (
    <div className={styles.variantCardSubNavbar}>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          onClick={() => onSelectTab(tab.id)}
          className={`${styles.variantCardSubNavbarTab} ${
            activeTab === tab.id
              ? styles.variantCardSubNavbarTabActive
              : styles.variantCardSubNavbarTabInactive
          }`}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}