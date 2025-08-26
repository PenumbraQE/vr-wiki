import { useState, useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { VRSection } from "@shared/schema";
import { searchSections } from "@/lib/search";

export default function SearchBar() {
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedScrapCode, setSelectedScrapCode] = useState<string>('all');
  const [selectedApplication, setSelectedApplication] = useState<string>('all');

  // Get all sections for search
  const { data: document } = useQuery({
    queryKey: ['/api/vr/latest'],
  });

  const { data: sections = [] } = useQuery<VRSection[]>({
    queryKey: ['/api/sections/all'],
  });

  // Extract unique filter options
  const categories = useMemo(() => Array.from(new Set(
    sections
      .map(s => s.defectCategory)
      .filter(Boolean)
      .map(cat => cat?.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()))
  )).sort(), [sections]);

  const scrapCodes = useMemo(() => Array.from(new Set(
    sections
      .map(s => s.scrapCode)
      .filter(Boolean)
      .filter(code => code !== '')
  )).sort((a, b) => parseInt(a!) - parseInt(b!)), [sections]);

  const applications = useMemo(() => Array.from(new Set(
    sections
      .map(s => s.application)
      .filter(Boolean)
      .filter(app => app && app.length > 0 && app.length < 100) // Filter out extremely long applications
      .map(app => app?.length > 50 ? app.substring(0, 50) + '...' : app) // Truncate long applications
  )).sort(), [sections]);

  // Get real products for product filter
  const { data: products = [] } = useQuery({
    queryKey: ['/api/products'],
  });

  const productOptions = useMemo(() => 
    products
      .slice(0, 20) // Limit to top 20 products for dropdown performance
      .map((product: any) => ({
        value: product.documentNumber,
        label: `${product.documentNumber} (${product.productDescription.substring(0, 30)}...)`
      }))
  , [products]);

  // Perform search with filters
  const searchResults = useMemo(() => {
    let filtered = sections;
    
    // Apply filters
    if (selectedCategory !== 'all') {
      filtered = filtered.filter(section => {
        const sectionCategory = section.defectCategory?.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
        return sectionCategory === selectedCategory;
      });
    }

    if (selectedScrapCode !== 'all') {
      filtered = filtered.filter(section => section.scrapCode === selectedScrapCode);
    }

    if (selectedApplication !== 'all') {
      filtered = filtered.filter(section => section.application === selectedApplication);
    }

    // Apply text search
    if (query.trim() && query.length >= 2) {
      filtered = searchSections(filtered, query);
    }

    // Show results if any filters are applied or search query exists
    const hasFilters = selectedCategory !== 'all' || selectedScrapCode !== 'all' || selectedApplication !== 'all' || (query.length >= 2);
    return hasFilters ? filtered.slice(0, 15) : [];
  }, [sections, query, selectedCategory, selectedScrapCode, selectedApplication]);

  // Close search when clicking outside (simplified approach)
  const handleInputBlur = () => {
    setTimeout(() => setIsOpen(false), 150); // Delay to allow result clicks
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setQuery(value);
    const hasFilters = selectedCategory !== 'all' || selectedScrapCode !== 'all' || selectedApplication !== 'all';
    setIsOpen(value.length >= 2 || hasFilters);
  };

  const clearAllFilters = () => {
    setQuery("");
    setSelectedCategory('all');
    setSelectedScrapCode('all');
    setSelectedApplication('all');
    setIsOpen(false);
  };

  const hasActiveFilters = selectedCategory !== 'all' || selectedScrapCode !== 'all' || selectedApplication !== 'all' || query;

  const handleResultClick = (sectionId: string) => {
    setQuery("");
    setIsOpen(false);
    // Navigate to section - trigger a custom event that the parent can listen to
    window.dispatchEvent(new CustomEvent('navigate-to-section', { detail: { sectionId } }));
  };

  const highlightMatch = (text: string, query: string) => {
    if (!query) return text;
    
    // Escape special regex characters to prevent errors
    const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(${escapedQuery})`, 'gi');
    const parts = text.split(regex);
    
    return parts.map((part, index) => 
      regex.test(part) ? (
        <span key={index} className="bg-yellow-200 dark:bg-yellow-800 font-medium">
          {part}
        </span>
      ) : part
    );
  };

  return (
    <div className="flex-1 max-w-md mx-4 search-container relative">
      <div className="relative">
        <input
          type="text"
          value={query}
          onChange={handleInputChange}
          onBlur={handleInputBlur}
          placeholder="Search defects, codes, or issues..."
          className="w-full pl-10 pr-4 py-2 border border-input rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent bg-background"
        />
        <i className="fas fa-search absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground"></i>
        
        {hasActiveFilters && (
          <button
            onClick={clearAllFilters}
            className="absolute right-3 top-1/2 transform -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            <i className="fas fa-times"></i>
          </button>
        )}
      </div>

      {/* Filter Dropdowns */}
      <div className="flex items-center space-x-2 mt-2">
        {/* Category Filter */}
        <select
          value={selectedCategory}
          onChange={(e) => {
            setSelectedCategory(e.target.value);
            setIsOpen(true);
          }}
          className="text-xs border border-input rounded px-2 py-1 bg-background text-foreground min-w-[120px]"
        >
          <option value="all">All Categories</option>
          {categories.map(cat => (
            <option key={cat} value={cat}>{cat}</option>
          ))}
        </select>

        {/* Scrap Code Filter */}
        <select
          value={selectedScrapCode}
          onChange={(e) => {
            setSelectedScrapCode(e.target.value);
            setIsOpen(true);
          }}
          className="text-xs border border-input rounded px-2 py-1 bg-background text-foreground min-w-[100px]"
        >
          <option value="all">All Codes</option>
          {scrapCodes.map(code => (
            <option key={code} value={code || ''}>Code {code}</option>
          ))}
        </select>

        {/* Application Filter */}
        <select
          value={selectedApplication}
          onChange={(e) => {
            setSelectedApplication(e.target.value);
            setIsOpen(true);
          }}
          className="text-xs border border-input rounded px-2 py-1 bg-background text-foreground min-w-[140px]"
        >
          <option value="all">All Applications</option>
          {applications.slice(0, 8).map(app => (
            <option key={app} value={app}>
              {app}
            </option>
          ))}
        </select>

        {/* Products Filter - Real Product Data */}
        <select
          className="text-xs border border-input rounded px-2 py-1 bg-background text-foreground min-w-[120px]"
          onChange={(e) => {
            if (e.target.value !== 'all') {
              setQuery(e.target.value);
              setIsOpen(true);
            }
          }}
        >
          <option value="all">By Product</option>
          {productOptions.map(product => (
            <option key={product.value} value={product.value}>
              {product.label}
            </option>
          ))}
        </select>

        {/* Active Filter Count */}
        {hasActiveFilters && (
          <div className="text-xs text-muted-foreground bg-secondary px-2 py-1 rounded">
            {searchResults.length} results
          </div>
        )}
      </div>

      {/* Search Results Dropdown */}
      {isOpen && searchResults.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-card border border-border rounded-lg shadow-lg z-50 max-h-96 overflow-y-auto">
          {searchResults.map((result) => (
            <button
              key={result.sectionId}
              onClick={() => handleResultClick(result.sectionId)}
              className="w-full px-4 py-3 text-left hover:bg-accent border-b border-border last:border-b-0 focus:bg-accent focus:outline-none"
            >
              <div className="flex items-center justify-between">
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-foreground truncate">
                    {highlightMatch(result.title, query)}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    {result.scrapCode && `Code: ${highlightMatch(result.scrapCode, query)} • `}
                    {result.defectCategory?.replace(/_/g, ' ')} • {result.application?.substring(0, 50)}
                    {result.application && result.application.length > 50 && '...'}
                  </div>
                  {result.issue && (
                    <div className="text-sm text-muted-foreground mt-1 line-clamp-2">
                      {highlightMatch(result.issue.substring(0, 100), query)}
                      {result.issue.length > 100 && '...'}
                    </div>
                  )}
                </div>
                <i className="fas fa-chevron-right text-muted-foreground ml-2"></i>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* No Results */}
      {isOpen && hasActiveFilters && searchResults.length === 0 && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-card border border-border rounded-lg shadow-lg z-50 px-4 py-3">
          <div className="text-muted-foreground text-center">
            <i className="fas fa-search mb-2"></i>
            <div>No results found</div>
            <div className="text-xs mt-1">Try adjusting your filters or search terms</div>
          </div>
        </div>
      )}
    </div>
  );
}
