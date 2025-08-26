import { VRSection } from "@shared/schema";
import { useMemo } from "react";

interface SidebarProps {
  sections: VRSection[];
  currentSectionId: string | null;
  isOpen: boolean;
  onSectionSelect: (sectionId: string) => void;
  onClose: () => void;
}

interface SectionGroup {
  title: string;
  icon: string;
  color: string;
  sections: VRSection[];
}

export default function Sidebar({ 
  sections, 
  currentSectionId, 
  isOpen, 
  onSectionSelect,
  onClose 
}: SidebarProps) {
  
  // Group sections by scrap code
  const groupedSections = useMemo(() => {
    const scrapCodeGroups: { [key: string]: VRSection[] } = {};
    const noCodeSections: VRSection[] = [];

    // First pass: group by scrap code
    sections.forEach(section => {
      if (section.scrapCode) {
        if (!scrapCodeGroups[section.scrapCode]) {
          scrapCodeGroups[section.scrapCode] = [];
        }
        scrapCodeGroups[section.scrapCode].push(section);
      } else {
        noCodeSections.push(section);
      }
    });

    // Convert to SectionGroup format
    const groups: SectionGroup[] = [];

    // Add N/A sections first
    if (noCodeSections.length > 0) {
      groups.push({
        title: "Acceptable Variations (N/A)",
        icon: "fas fa-check-circle",
        color: "green",
        sections: noCodeSections
      });
    }

    // Add scrap code groups in numerical order
    const sortedCodes = Object.keys(scrapCodeGroups).sort((a, b) => parseInt(a) - parseInt(b));
    
    sortedCodes.forEach(code => {
      const codeNum = parseInt(code);
      let title = `Scrap Code ${code}`;
      let icon = "fas fa-exclamation-triangle";
      let color = "red";

      // Assign descriptive titles and colors based on code ranges
      if (codeNum >= 100 && codeNum < 200) {
        title = `Critical Safety (${code})`;
        icon = "fas fa-exclamation-triangle";
        color = "red";
      } else if (codeNum >= 200 && codeNum < 300) {
        title = `Manufacturing Defects (${code})`;
        icon = "fas fa-tools";
        color = "orange";
      } else if (codeNum >= 400 && codeNum < 500) {
        title = `Coating Issues (${code})`;
        icon = "fas fa-paint-brush";
        color = "blue";
      } else if (codeNum >= 500 && codeNum < 600) {
        title = `Structural Damage (${code})`;
        icon = "fas fa-wrench";
        color = "purple";
      } else if (codeNum >= 600 && codeNum < 700) {
        title = `Contamination (${code})`;
        icon = "fas fa-biohazard";
        color = "yellow";
      } else if (codeNum >= 700 && codeNum < 800) {
        title = `Dimensional Issues (${code})`;
        icon = "fas fa-ruler";
        color = "indigo";
      }

      groups.push({
        title,
        icon,
        color,
        sections: scrapCodeGroups[code]
      });
    });

    return groups;
  }, [sections]);

  const getColorClasses = (color: string, isActive: boolean = false) => {
    const colors = {
      gray: isActive ? 'bg-gray-100 text-gray-800' : 'bg-gray-50 text-gray-700',
      red: isActive ? 'bg-red-100 text-red-800' : 'bg-red-50 text-red-700',
      orange: isActive ? 'bg-orange-100 text-orange-800' : 'bg-orange-50 text-orange-700',
      blue: isActive ? 'bg-blue-100 text-blue-800' : 'bg-blue-50 text-blue-700',
      purple: isActive ? 'bg-purple-100 text-purple-800' : 'bg-purple-50 text-purple-700',
      green: isActive ? 'bg-green-100 text-green-800' : 'bg-green-50 text-green-700',
      indigo: isActive ? 'bg-indigo-100 text-indigo-800' : 'bg-indigo-50 text-indigo-700',
    };
    return colors[color as keyof typeof colors] || colors.gray;
  };

  const getBadgeClasses = (color: string) => {
    const colors = {
      red: 'text-red-600 bg-red-100',
      orange: 'text-orange-600 bg-orange-100',
      blue: 'text-blue-600 bg-blue-100',
      purple: 'text-purple-600 bg-purple-100',
      green: 'text-green-600 bg-green-100',
      indigo: 'text-indigo-600 bg-indigo-100',
    };
    return colors[color as keyof typeof colors] || 'text-gray-600 bg-gray-100';
  };

  return (
    <aside 
      className={`w-80 bg-card border-r border-border flex flex-col transform ${
        isOpen ? 'translate-x-0' : '-translate-x-full'
      } lg:translate-x-0 transition-transform duration-300 ease-in-out fixed lg:relative h-full z-30`}
    >
      <div className="p-4 border-b border-border">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-foreground">Visual Reference Standards</h2>
          <button 
            onClick={onClose}
            className="lg:hidden p-1 rounded hover:bg-accent"
          >
            <i className="fas fa-times text-muted-foreground"></i>
          </button>
        </div>
        <div className="flex items-center space-x-2 text-xs text-muted-foreground">
          <span>{sections.length}</span>
          <span>defect categories</span>
        </div>
      </div>
      
      <div className="flex-1 overflow-y-auto">
        <div className="p-2">
          {groupedSections.map((group) => (
            <div key={group.title} className="mb-4">
              <div className={`flex items-center px-3 py-2 text-sm font-medium rounded-lg mb-2 ${getColorClasses(group.color)}`}>
                <i className={`${group.icon} mr-2`}></i>
                {group.title}
              </div>
              
              <div className="ml-4 space-y-1">
                {group.sections.map((section) => {
                  const isActive = section.sectionId === currentSectionId;
                  return (
                    <button
                      key={section.sectionId}
                      onClick={() => onSectionSelect(section.sectionId)}
                      className={`nav-item w-full text-left px-3 py-2 text-sm rounded-md flex items-center justify-between ${
                        isActive 
                          ? 'active bg-primary text-primary-foreground' 
                          : 'text-foreground hover:bg-accent'
                      }`}
                    >
                      <span className="truncate pr-2">{section.title}</span>
                      {section.scrapCode && (
                        <span className={`text-xs px-2 py-0.5 rounded flex-shrink-0 ${
                          isActive 
                            ? 'bg-primary-foreground text-primary' 
                            : getBadgeClasses(group.color)
                        }`}>
                          {section.scrapCode}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
