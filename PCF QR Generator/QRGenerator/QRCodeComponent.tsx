import * as React from 'react';
import { QRCanvas } from 'qrcanvas-react';
import { useConstCallback } from '@uifabric/react-hooks';

export interface IQRCodeComponentProps {
  inputText: string;
  height: number;
  downloadButtonFontSize?: number;
  downloadButtonBackgroundColor?: string;
  downloadButtonIconColor?: string;
  downloadButtonBorderColor?: string;
  downloadButtonBorderRadius?: number;
  onDownload: () => void;
}

let canvasComponent: QRCanvas;

export const QRCodeComponent: React.FunctionComponent<IQRCodeComponentProps> = props => {
  const { inputText, height, downloadButtonFontSize, downloadButtonBackgroundColor, 
          downloadButtonIconColor, downloadButtonBorderColor, downloadButtonBorderRadius, onDownload } = props;
  
  // Calculate cell size based on height (similar to how the working one does it)
  const qrSize = Math.max(50, Math.min(1000, height));
  const cellSize = Math.max(1, Math.floor(qrSize / 25)); // Approximate cell size
  
  const options = { 
    cellSize: cellSize, 
    data: inputText || "",
    correctLevel: 'M' as const
  };

  const downloadQRCode = useConstCallback((event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    onDownload();
  });

  // Build button styles from props
  const buttonStyle: React.CSSProperties = {
    padding: '8px 16px',
    cursor: 'pointer',
    display: 'block',
    visibility: 'visible',
    opacity: 1,
    border: downloadButtonBorderColor ? `1px solid ${downloadButtonBorderColor}` : '1px solid #ccc',
    outline: 'none',
    position: 'relative',
    zIndex: 1000,
    minWidth: '100px',
    minHeight: '36px',
    fontSize: downloadButtonFontSize ? `${downloadButtonFontSize}px` : '14px',
    backgroundColor: downloadButtonBackgroundColor || '#0078d4',
    color: downloadButtonIconColor || 'white',
    borderRadius: downloadButtonBorderRadius ? `${downloadButtonBorderRadius}px` : '4px',
    marginTop: '10px'
  };

  const containerStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '10px'
  };

  const qrDisplayStyle: React.CSSProperties = {
    width: `${qrSize}px`,
    height: `${qrSize}px`,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  };

  return (
    <div style={containerStyle}>
      <div id="qr-display" style={qrDisplayStyle}>
        {inputText ? (
          <QRCanvas 
            ref={(elm: QRCanvas) => { 
              if (elm) {
                canvasComponent = elm;
              }
            }} 
            options={options} 
          />
        ) : (
          <div>No input text provided</div>
        )}
      </div>
      <button 
        onClick={downloadQRCode}
        style={buttonStyle}
        disabled={false}
      >
        Download
      </button>
    </div>
  );
};

export function getCanvasComponent(): QRCanvas | undefined {
  return canvasComponent;
}








