'use client';

import { createContext, useContext, useState } from 'react';
import { useServerInsertedHTML } from 'next/navigation';
import { BaseProvider, DarkTheme, LightTheme } from 'baseui';
import { Provider as StyletronProvider } from 'styletron-react';
import { Client, Server } from 'styletron-engine-monolithic';

const ThemeContext = createContext(null);
export const useTheme = () => useContext(ThemeContext);

export function Providers({ children }) {
  const [engine] = useState(() => typeof window === 'undefined'
    ? new Server()
    : new Client({ hydrate: document.getElementsByClassName('_styletron_hydrate_') }));
  const [dark, setDark] = useState(false);

  useServerInsertedHTML(() => {
    if (!(engine instanceof Server)) return null;
    return engine.getStylesheets().map((sheet, index) => (
      <style className="_styletron_hydrate_" key={index} dangerouslySetInnerHTML={{ __html: sheet.css }} />
    ));
  });

  return <StyletronProvider value={engine}><BaseProvider theme={dark ? DarkTheme : LightTheme}>
    <ThemeContext.Provider value={{ dark, setDark }}>{children}</ThemeContext.Provider>
  </BaseProvider></StyletronProvider>;
}

