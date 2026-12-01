import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AxiosError, AxiosHeaders } from 'axios';

vi.mock('../services/api', () => ({ default: { post: vi.fn() } }));
const api = (await import('../services/api')).default;
const { default: CurriculumImport } = await import('./CurriculumImport');
const { useLanguageStore } = await import('../i18n');

const page = new File(['<html>curriculum</html>'], 'curriculum.html', { type: 'text/html' });

const choose = async (container: HTMLElement) => {
  const input = container.querySelector('input[type="file"]') as HTMLInputElement;
  await userEvent.upload(input, page);
};

beforeEach(() => vi.resetAllMocks());

describe('CurriculumImport', () => {
  it('uploads the chosen page and shows what was imported', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { class_id: 'TTV22SAI', courses: 58, total_credits: 240, start: 'Syksy 2022' } });
    const { container } = render(<MemoryRouter><CurriculumImport classId="TTV22SAI" /></MemoryRouter>);
    expect(screen.getByText(/Tunnus: TTV22SAI/)).toBeInTheDocument();

    await choose(container);

    expect(api.post).toHaveBeenCalledOnce();
    const [url, body] = vi.mocked(api.post).mock.calls[0];
    expect(url).toBe('/curriculum/import');
    expect((body as FormData).get('file')).toBe(page);
    expect(await screen.findByRole('status')).toHaveTextContent('Curriculum TTV22SAI imported: 58 courses, 240 cr.');
    expect(screen.getByRole('link', { name: 'View your studies' })).toHaveAttribute('href', '/curriculum');
  });

  it("shows the API's refusal in Finnish", async () => {
    useLanguageStore.setState({ lang: 'fi' });
    vi.mocked(api.post).mockRejectedValue(new AxiosError('Unprocessable', 'ERR', undefined, undefined, {
      status: 422, statusText: '', headers: {}, config: { headers: new AxiosHeaders() },
      data: { detail: 'This curriculum page is for another class than yours' },
    }));
    const { container } = render(<MemoryRouter><CurriculumImport classId="TTV22SAI" /></MemoryRouter>);
    await choose(container);
    expect(await screen.findByRole('alert')).toHaveTextContent('Tämä opetussuunnitelma on toisen ryhmän kuin sinun');
  });
});
