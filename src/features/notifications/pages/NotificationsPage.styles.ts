import styled from "styled-components";
import { media } from "@/theme";

export const Layout = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 20px;
  align-items: start;

  ${media.lg} {
    grid-template-columns: minmax(0, 1fr) 360px;
  }
`;

export const Side = styled.div`
  ${media.lg} {
    position: sticky;
    top: 88px;
  }
`;

export const Card = styled.div<{ $flush?: boolean }>`
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: ${({ $flush }) => ($flush ? "0" : "20px")};
  overflow: hidden;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.xl};
  background: ${({ theme }) => theme.colors.card};

  ${media.md} {
    padding: ${({ $flush }) => ($flush ? "0" : "24px")};
  }
`;

export const Step = styled.section`
  display: flex;
  flex-direction: column;
  gap: 14px;

  & + & {
    padding-top: 20px;
    border-top: 1px solid ${({ theme }) => theme.colors.border};
  }
`;

export const StepHead = styled.h3`
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0;
  font-family: ${({ theme }) => theme.fonts.display};
  font-size: 1.0625rem;

  span {
    display: grid;
    place-items: center;
    width: 26px;
    height: 26px;
    border-radius: 50%;
    background: ${({ theme }) => theme.colors.primary.DEFAULT};
    color: ${({ theme }) => theme.colors.primary.foreground};
    font-size: 0.8125rem;
  }
`;

export const AudienceGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;

  ${media.md} {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
`;

export const AudienceOption = styled.button<{ $on: boolean }>`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  min-width: 0;
  padding: 12px;
  border: 1.5px solid
    ${({ theme, $on }) => ($on ? theme.colors.primary.DEFAULT : theme.colors.border)};
  border-radius: ${({ theme }) => theme.radii.lg};
  background: ${({ theme, $on }) =>
    $on ? theme.alpha(theme.colors.primary.DEFAULT, 0.06) : theme.colors.card};
  color: ${({ theme }) => theme.colors.foreground};
  text-align: left;
  cursor: pointer;
  transition:
    border-color 0.15s,
    background 0.15s;

  svg {
    color: ${({ theme, $on }) =>
      $on ? theme.colors.primary.DEFAULT : theme.colors.muted.foreground};
  }

  strong {
    font-size: 0.875rem;
  }

  small {
    color: ${({ theme }) => theme.colors.muted.foreground};
    font-size: 0.75rem;
    line-height: 1.35;
  }

  &:hover {
    border-color: ${({ theme }) => theme.colors.primary.DEFAULT};
  }
`;

export const Chips = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
`;

export const Chip = styled.button<{ $on: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  padding: 6px 12px;
  border: 1px solid
    ${({ theme, $on }) => ($on ? theme.colors.primary.DEFAULT : theme.colors.border)};
  border-radius: ${({ theme }) => theme.radii.full};
  background: ${({ theme, $on }) => ($on ? theme.colors.primary.DEFAULT : "transparent")};
  color: ${({ theme, $on }) =>
    $on ? theme.colors.primary.foreground : theme.colors.foreground};
  font-size: 0.8125rem;
  font-weight: 600;
  cursor: pointer;
  overflow-wrap: anywhere;
`;

export const CheckList = styled.div`
  display: flex;
  flex-direction: column;
  max-height: 260px;
  overflow-y: auto;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.lg};
`;

export const CheckRow = styled.label`
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  cursor: pointer;

  & + & {
    border-top: 1px solid ${({ theme }) => theme.colors.border};
  }

  span {
    flex: 1;
    min-width: 0;
    font-weight: 600;
    overflow-wrap: anywhere;
  }

  small {
    flex-shrink: 0;
    color: ${({ theme }) => theme.colors.muted.foreground};
  }
`;

export const PeoplePicker = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

export const SearchBox = styled.div`
  position: relative;

  svg {
    position: absolute;
    top: 50%;
    left: 12px;
    transform: translateY(-50%);
    color: ${({ theme }) => theme.colors.muted.foreground};
    pointer-events: none;
  }

  input {
    padding-left: 36px;
  }
`;

export const Results = styled.div`
  max-height: 280px;
  overflow-y: auto;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.lg};

  > p {
    padding: 14px;
  }
`;

export const ResultRow = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;

  & + & {
    border-top: 1px solid ${({ theme }) => theme.colors.border};
  }

  div {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
  }

  strong {
    font-size: 0.875rem;
  }

  small {
    color: ${({ theme }) => theme.colors.muted.foreground};
    font-size: 0.75rem;
    overflow-wrap: anywhere;
  }
`;

export const Field = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

export const Counter = styled.small`
  align-self: flex-end;
  color: ${({ theme }) => theme.colors.muted.foreground};
  font-size: 0.75rem;
`;

export const ToggleRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px;
  border-radius: ${({ theme }) => theme.radii.lg};
  background: ${({ theme }) => theme.colors.muted.DEFAULT};

  div {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  strong {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 0.875rem;
  }

  small {
    color: ${({ theme }) => theme.colors.muted.foreground};
    font-size: 0.75rem;
  }
`;

export const Reach = styled.div`
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px;
  border-radius: ${({ theme }) => theme.radii.lg};
  background: ${({ theme }) => theme.alpha(theme.colors.primary.DEFAULT, 0.06)};

  div {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  small {
    color: ${({ theme }) => theme.colors.muted.foreground};
    font-size: 0.8125rem;
    overflow-wrap: anywhere;
  }
`;

export const ReachCount = styled.span`
  display: inline-flex;
  align-items: center;
  min-width: 2ch;
  color: ${({ theme }) => theme.colors.primary.DEFAULT};
  font-family: ${({ theme }) => theme.fonts.display};
  font-size: 2rem;
  font-weight: 700;
  line-height: 1;
`;

export const PreviewLabel = styled.p`
  margin: 0 0 -10px;
  color: ${({ theme }) => theme.colors.muted.foreground};
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
`;

export const Preview = styled.div`
  display: flex;
  gap: 12px;
  padding: 14px;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-left: 3px solid ${({ theme }) => theme.colors.secondary.DEFAULT};
  border-radius: ${({ theme }) => theme.radii.lg};
  box-shadow: 0 6px 20px -12px rgba(0, 0, 0, 0.25);

  > div {
    min-width: 0;
  }

  strong {
    display: block;
    font-size: 0.875rem;
    overflow-wrap: anywhere;
  }

  p {
    display: -webkit-box;
    margin: 4px 0;
    overflow: hidden;
    color: ${({ theme }) => theme.colors.muted.foreground};
    font-size: 0.8125rem;
    line-height: 1.45;
    white-space: pre-line;
    overflow-wrap: anywhere;
    -webkit-line-clamp: 5;
    -webkit-box-orient: vertical;
  }

  small {
    color: ${({ theme }) => theme.colors.muted.foreground};
    font-size: 0.6875rem;
  }
`;

export const PreviewIcon = styled.span`
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: ${({ theme }) => theme.alpha(theme.colors.secondary.DEFAULT, 0.15)};
  color: ${({ theme }) => theme.colors.secondary.DEFAULT};
`;

export const Muted = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.colors.muted.foreground};
  font-size: 0.875rem;
`;

export const HistoryList = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const HistoryItem = styled.li`
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px 20px;
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};

  p {
    margin: 0;
    color: ${({ theme }) => theme.colors.muted.foreground};
    font-size: 0.875rem;
    line-height: 1.5;
    white-space: pre-line;
    overflow-wrap: anywhere;
  }
`;

export const HistoryTop = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 4px 12px;

  strong {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  time {
    color: ${({ theme }) => theme.colors.muted.foreground};
    font-size: 0.75rem;
    white-space: nowrap;
  }
`;

export const Meta = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  color: ${({ theme }) => theme.colors.muted.foreground};
  font-size: 0.75rem;

  span {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    min-width: 0;
  }
`;
