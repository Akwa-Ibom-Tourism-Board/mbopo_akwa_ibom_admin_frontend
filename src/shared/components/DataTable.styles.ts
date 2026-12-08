import styled from "styled-components";

export const Wrap = styled.div`
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.xl};
  background: ${({ theme }) => theme.colors.card};
  overflow: hidden;
`;

export const Toolbar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};

  > :first-child {
    flex: 1 1 220px;
    min-width: 0;
  }
`;

// Phones: a tidy 2-up grid instead of one dropdown per line. Wider: the
// original inline row, each filter keeping its own sizing.
export const Filters = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  flex: 1 1 100%;

  > * {
    flex: none !important;
    width: 100%;
    min-width: 0 !important;
  }

  @media (min-width: 768px) {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    flex: 0 1 auto;

    > * {
      width: auto;
      min-width: 150px !important;
      flex: 0 1 190px !important;
    }
  }
`;

export const BulkBar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  padding: 10px 16px;
  background: ${({ theme }) => theme.alpha(theme.colors.primary.DEFAULT, 0.08)};
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};
  font-size: 0.875rem;
  font-weight: 600;
`;

export const BulkActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-left: auto;
`;

// Horizontal scroll on small screens rather than squashing columns.
// Dimmed + non-interactive while a server page is mid-fetch, so clicking
// Next visibly does something instead of silently keeping the old rows on
// screen with no feedback (React Query's placeholderData intentionally
// keeps them mounted — see ContestantsList/ApplicantsList's useQuery calls).
export const Scroll = styled.div<{ $busy?: boolean }>`
  overflow-x: auto;
  opacity: ${({ $busy }) => ($busy ? 0.5 : 1)};
  pointer-events: ${({ $busy }) => ($busy ? "none" : "auto")};
  transition: opacity ${({ theme }) => theme.transitions.fast};
`;

export const Table = styled.table<{ $compact?: boolean }>`
  width: 100%;
  min-width: ${({ $compact }) => ($compact ? "0" : "640px")};
  border-collapse: collapse;
  font-size: 0.875rem;

  @media (min-width: 768px) {
    min-width: 640px;
  }
`;

// A column that drops out on phones (its content is shown elsewhere, e.g.
// under the name) so the table fits without sideways scrolling.
export const mobileHidden = `
  @media (max-width: 767px) {
    display: none;
  }
`;

export const Th = styled.th<{ $sortable?: boolean; $hideOnMobile?: boolean }>`
  ${({ $hideOnMobile }) => ($hideOnMobile ? mobileHidden : "")}
  padding: 12px 16px;
  background: ${({ theme }) => theme.colors.muted.DEFAULT};
  color: ${({ theme }) => theme.colors.muted.foreground};
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  text-align: left;
  text-transform: uppercase;
  white-space: nowrap;
`;

export const SortButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  letter-spacing: inherit;
  text-transform: inherit;
  cursor: pointer;

  &:hover {
    color: ${({ theme }) => theme.colors.foreground};
  }
`;

export const Tr = styled.tr<{ $selected?: boolean; $clickable?: boolean }>`
  border-top: 1px solid ${({ theme }) => theme.colors.border};
  background: ${({ theme, $selected }) =>
    $selected
      ? theme.alpha(theme.colors.primary.DEFAULT, 0.06)
      : "transparent"};
  cursor: ${({ $clickable }) => ($clickable ? "pointer" : "default")};

  &:hover {
    background: ${({ theme }) => theme.colors.muted.DEFAULT};
  }
`;

export const Td = styled.td<{ $hideOnMobile?: boolean }>`
  ${({ $hideOnMobile }) => ($hideOnMobile ? mobileHidden : "")}
  padding: 12px 16px;
  color: ${({ theme }) => theme.colors.foreground};
  vertical-align: middle;
`;

export const CheckCell = styled.td`
  width: 44px;
  padding: 12px 0 12px 16px;
`;

export const Footer = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border-top: 1px solid ${({ theme }) => theme.colors.border};
  color: ${({ theme }) => theme.colors.muted.foreground};
  font-size: 0.8125rem;
`;

export const Pager = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

// Collapsible filter panel that sits under the toolbar.
export const FilterPanel = styled.div`
  padding: 14px 16px;
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};
  background: ${({ theme }) => theme.colors.muted.DEFAULT};
`;

export const FilterGrid = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;

  @media (min-width: 640px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  @media (min-width: 1024px) {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
`;

export const FilterField = styled.label`
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;

  > span {
    color: ${({ theme }) => theme.colors.muted.foreground};
    font-size: 0.75rem;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }
`;

export const FilterFoot = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 14px;
`;

export const ActiveChips = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 10px 16px;
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};
`;

export const ActiveChip = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  padding: 4px 10px;
  border: 0;
  border-radius: ${({ theme }) => theme.radii.full};
  background: ${({ theme }) => theme.alpha(theme.colors.primary.DEFAULT, 0.1)};
  color: ${({ theme }) => theme.colors.primary.DEFAULT};
  font-size: 0.75rem;
  font-weight: 600;
  cursor: pointer;
`;
