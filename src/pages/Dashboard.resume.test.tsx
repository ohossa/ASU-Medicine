import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import Dashboard from './Dashboard';

vi.mock('../app/components/PortalShell', () => ({ PortalShell: ({ children }: React.PropsWithChildren) => <>{children}</> }));

beforeEach(() => localStorage.clear());

it('offers a direct link to the current account’s unfinished question', () => {
  localStorage.setItem('asu_quiz_session:alice:1:Anatomy', JSON.stringify({
    chapterId: 1, subjectName: 'Anatomy', moduleCode: 'MUG-3', studyMode: 'mcq',
    current: 3, questionIds: ['q1', 'q2', 'q3', 'q4', 'q5'], timestamp: 1, finished: false,
  }));
  localStorage.setItem('asu_quiz_session:bob:1:Other', JSON.stringify({
    chapterId: 1, subjectName: 'Other', moduleCode: 'MGL-3',
    current: 0, questionIds: ['q'], timestamp: 2, finished: false,
  }));
  render(<MemoryRouter><Dashboard accountId="alice" studentYear={3} /></MemoryRouter>);
  expect(screen.getByRole('link', { name: 'Resume practice' })).toHaveAttribute(
    'href', '/year-3/mug-3/mcq?chapter=1&resume=Anatomy',
  );
  expect(screen.getByText(/Question 4 \/ 5/)).toBeInTheDocument();
});

it('keeps drafts belonging to another account private', () => {
  localStorage.setItem('asu_quiz_session:bob:1:Other', JSON.stringify({
    chapterId: 1, subjectName: 'Other', moduleCode: 'MGL-3', current: 0,
    questionIds: ['q'], timestamp: 2, finished: false,
  }));
  render(<MemoryRouter><Dashboard accountId="alice" studentYear={2} /></MemoryRouter>);
  expect(screen.queryByRole('link', { name: 'Resume practice' })).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Browse modules' })).toHaveAttribute('href', '/year-2');
});
