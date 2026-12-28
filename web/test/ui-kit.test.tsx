import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { I18nProvider } from '../src/i18n/provider';
import { AnimatedBadge } from '../src/components/ui/badge';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '../src/components/ui/breadcrumb';
import { Button } from '../src/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../src/components/ui/card';
import { Checkbox } from '../src/components/ui/checkbox';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '../src/components/ui/collapsible';
import { Dock, DockItem } from '../src/components/ui/dock';
import { FileTree, FileTreeFile } from '../src/components/ui/file-tree';
import { Input } from '../src/components/ui/input';
import { NocturneMark } from '../src/components/ui/mark';
import { Pagination } from '../src/components/ui/pagination';
import { RadioGroup, RadioGroupItem } from '../src/components/ui/radio';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../src/components/ui/select';
import { RangeSlider } from '../src/components/ui/slider';
import { Switch } from '../src/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../src/components/ui/tabs';
import { Toaster } from '../src/components/ui/toaster';
import { Tooltip, TooltipProvider } from '../src/components/ui/tooltip';

function KitHarness() {
  const [checked, setChecked] = useState(true);
  const [on, setOn] = useState(false);
  const [tab, setTab] = useState('one');
  const [page, setPage] = useState(1);
  const [radio, setRadio] = useState('a');
  const [select, setSelect] = useState('one');
  const [open, setOpen] = useState(true);
  const [range, setRange] = useState(50);

  return (
    <I18nProvider>
      <TooltipProvider>
        <Button>Primary action</Button>
        <AnimatedBadge status="success">Saved</AnimatedBadge>
        <Card>
          <CardHeader>
            <CardTitle>Card title</CardTitle>
            <CardDescription>Card description</CardDescription>
          </CardHeader>
          <CardContent>Card body</CardContent>
        </Card>
        <Checkbox checked={checked} onCheckedChange={setChecked} label="Visible" />
        <Switch checked={on} onCheckedChange={setOn} label="Snap" />
        <Input label="Name" value="Ada" onChange={() => undefined} />
        <Select value={select} onValueChange={setSelect}>
          <SelectTrigger>
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="one">One</SelectItem>
            <SelectItem value="two">Two</SelectItem>
          </SelectContent>
        </Select>
        <Collapsible open={open} onOpenChange={setOpen}>
          <CollapsibleTrigger>Section toggle</CollapsibleTrigger>
          <CollapsibleContent>Section body</CollapsibleContent>
        </Collapsible>
        <Tabs value={tab} onValueChange={setTab} variant="pill">
          <TabsList>
            <TabsTrigger value="one">Tab one</TabsTrigger>
            <TabsTrigger value="two">Tab two</TabsTrigger>
          </TabsList>
          <TabsContent value="one">Panel one</TabsContent>
          <TabsContent value="two">Panel two</TabsContent>
        </Tabs>
        <Pagination totalPages={5} page={page} onPageChange={setPage} />
        <RadioGroup value={radio} onValueChange={setRadio}>
          <RadioGroupItem value="a" label="Alpha" />
          <RadioGroupItem value="b" label="Beta" />
        </RadioGroup>
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbPage>Home</BreadcrumbPage>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Editor</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <Dock>
          <DockItem active aria-label="Blocks" onClick={() => undefined}>
            B
          </DockItem>
        </Dock>
        <FileTree value="layer-a" onValueChange={() => undefined}>
          <FileTreeFile value="layer-a" name="Layer A" />
          <FileTreeFile value="layer-b" name="Layer B" />
        </FileTree>
        <RangeSlider min={0} max={100} value={range} onValueChange={setRange} aria-label="Opacity" />
        <Tooltip content="Tooltip text">
          <button type="button">Hover target</button>
        </Tooltip>
        <Toaster />
      </TooltipProvider>
    </I18nProvider>
  );
}

describe('Dusk UI kit', () => {
  it('renders the vendored beUI wrappers Dusk-themed', () => {
    render(<KitHarness />);
    expect(screen.getByText('Primary action')).toBeInTheDocument();
    expect(screen.getByText('Saved')).toBeInTheDocument();
    expect(screen.getByText('Card title')).toBeInTheDocument();
    expect(screen.getByText('Section body')).toBeInTheDocument();
    expect(screen.getByText('Panel one')).toBeInTheDocument();
    expect(screen.getByText('Home')).toBeInTheDocument();
    expect(screen.getByText('Layer A')).toBeInTheDocument();
    expect(screen.getByRole('slider', { name: 'Opacity' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Blocks' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('checkbox', { name: 'Visible' }));
    expect(document.querySelector('[class*="bg-emerald-500"]')).toBeTruthy();
  });

  it('clips the RangeSlider progress fill to the track capsule', () => {
    render(
      <RangeSlider
        min={25}
        max={400}
        step={5}
        value={83}
        showTicks={false}
        className="ring-1 ring-inset ring-border"
        aria-label="Zoom level"
        onValueChange={() => undefined}
      />,
    );
    const slider = screen.getByRole('slider', { name: 'Zoom level' });
    const track = slider.parentElement as HTMLElement;
    const fillClip = track.children[0] as HTMLElement;
    const fill = fillClip.children[0] as HTMLElement;
    expect(track).toHaveClass('overflow-hidden', 'rounded-lg', 'ring-1', 'ring-inset');
    expect(fillClip).toHaveClass('pointer-events-none', 'absolute', 'inset-0', 'overflow-hidden', 'rounded-lg');
    expect(fillClip.className).not.toContain('inset-x-[2px]');
    expect(fill).toHaveClass('rounded-lg');
  });

  it('renders the Keyline Moon Haze logo mark', () => {
    const { container } = render(<NocturneMark />);
    const path = container.querySelector('svg path');
    expect(path?.getAttribute('d')).toContain('M18.3264 13');
    expect(path?.getAttribute('d')).toContain('M4 17H20');
    const favicon = readFileSync(join(process.cwd(), 'public/favicon.svg'), 'utf8');
    expect(favicon).toContain('M18.3264 13');
    expect(favicon).toContain('Nocturne favicon');
  });

  it('feeds translated labels into vendored beUI components', () => {
    const { unmount } = render(
      <I18nProvider initialLocale="ja">
        <Pagination totalPages={3} page={1} onPageChange={() => undefined} />
      </I18nProvider>,
    );
    expect(screen.getByRole('button', { name: '前のページ' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '次のページ' })).toBeInTheDocument();
    unmount();
    render(
      <I18nProvider initialLocale="zh-CN">
        <Pagination totalPages={3} page={1} onPageChange={() => undefined} />
      </I18nProvider>,
    );
    expect(screen.getByRole('button', { name: '上一页' })).toBeInTheDocument();
  });

  it('uses Dusk semantic tokens in generated CSS and scopes Paper to the preview root', () => {
    const css = readFileSync(join(process.cwd(), 'src/styles/tokens.css'), 'utf8');
    const rootBlock = css.slice(css.indexOf(':root {'), css.indexOf('}', css.indexOf(':root {')));
    expect(rootBlock).toContain('--background: #13131E;');
    expect(rootBlock).toContain('--foreground: #DDDDF5;');
    expect(rootBlock).toContain('--primary: #8085C9;');
    expect(rootBlock).toContain('--border: #262644;');
    expect(rootBlock).toContain('--ring: #A9ADE0;');
    expect(rootBlock).not.toMatch(/--background:\s*#ECECF8/);
    expect(css).toContain('[data-card-theme="paper"]');
    expect(css).toContain('--nocturne-paper: #ECECF8;');
  });

  it('never imports lucide icons and keeps editor code behind ui wrappers', () => {
    const root = join(process.cwd(), 'src');
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir)) {
        const full = join(dir, entry);
        if (statSync(full).isDirectory()) walk(full);
        else if (/\.(ts|tsx)$/.test(entry)) files.push(full);
      }
    };
    walk(root);
    const all = files.map((file) => ({ file, text: readFileSync(file, 'utf8') }));
    expect(all.filter(({ text }) => text.includes('lucide-react'))).toEqual([]);
    const directBeui = all.filter(
      ({ file, text }) => file.includes(`${join('src', 'editor')}`) && text.includes('@/components/beui/'),
    );
    expect(directBeui).toEqual([]);
    // Every vendored beUI component is referenced through a wrapper or a shared helper.
    const wrapperText = all
      .filter(({ file }) => file.includes(`${join('src', 'components', 'ui')}`) || file.includes(`${join('src', 'i18n')}`))
      .map(({ text }) => text)
      .join('\n');
    for (const name of ['action-swap-blur', 'animated-badge', 'card', 'checkbox', 'collapsible', 'command-palette', 'context-menu', 'dock', 'dropdown-menu', 'expandable-control', 'file-tree', 'input', 'pagination', 'radio', 'range-slider', 'select', 'switch', 'tabs', 'tooltip', 'animated-toast-stack', 'breadcrumb', 'animated-sidebar', 'morphing-modal', 'color-picker', 'scroll-progress', 'scroll-reveal', 'text-reveal', 'text-shimmer', 'text-cascade', 'wave-reveal', 'shader-background', 'magnetic', 'button-magnetic']) {
      expect(wrapperText, name).toContain(name);
    }
  });
});
