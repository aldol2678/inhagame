// The recorded current look of Main Hall and Jeongseok: a coarse grid per view.
// Each cell keeps its mean colour and its contrast (standard deviation of brightness), so
// a pattern that changes inside a cell without moving the mean is noticed too.
// Browser harness, hosted smoke and Node contracts share this file, so it stays pure.
export const LOOK_COLUMNS=32,LOOK_ROWS=18;
// Same renderer, same drawing buffer size and same source reproduce the grid exactly, on
// GitHub and locally. The margin only absorbs rasterizer differences between browser builds: one cell by 8/255 in colour or contrast, all cells by 1/255.
export const LOOK_LIMITS=Object.freeze({cell:8,mean:1});
const CHANNELS=4;

// RGBA bytes bottom-up, as gl.readPixels returns them. Rows are recorded top-down.
export function lookGrid(data,width,height,columns=LOOK_COLUMNS,rows=LOOK_ROWS){
  if(data.length!==width*height*4||width<columns||height<rows)throw Error('Unexpected framebuffer for the look grid');
  const sums=new Float64Array(columns*rows*3),light=new Float64Array(columns*rows),squares=new Float64Array(columns*rows),counts=new Uint32Array(columns*rows);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const cell=Math.floor(y*rows/height)*columns+Math.floor(x*columns/width),source=((height-1-y)*width+x)*4;
    counts[cell]++;for(let k=0;k<3;k++)sums[cell*3+k]+=data[source+k];
    const brightness=(data[source]+data[source+1]+data[source+2])/3;light[cell]+=brightness;squares[cell]+=brightness*brightness;
  }
  const rowsHex=[];
  for(let r=0;r<rows;r++){
    let line='';
    for(let c=0;c<columns;c++){
      const cell=r*columns+c,n=counts[cell],contrast=Math.sqrt(Math.max(0,squares[cell]/n-(light[cell]/n)**2));
      for(const value of [...[0,1,2].map(k=>sums[cell*3+k]/n),contrast])line+=Math.round(value).toString(16).padStart(2,'0');
    }
    rowsHex.push(line);
  }
  return rowsHex;
}
const bytes=grid=>{
  if(!Array.isArray(grid)||!grid.length||grid.some(row=>!/^([0-9a-f]{8})+$/.test(row)||row.length!==grid[0].length))throw Error('Invalid look grid');
  return grid.map(row=>row.match(/../g).map(value=>parseInt(value,16)));
};
export function compareLook(recorded,actual,limits=LOOK_LIMITS){
  const before=bytes(recorded),after=bytes(actual);
  if(before.length!==after.length||before[0].length!==after[0].length)throw Error('Look grids have different sizes');
  let total=0,maxCell=0;const cells=[];
  for(let r=0;r<before.length;r++)for(let c=0;c<before[r].length;c+=CHANNELS){
    const delta=Math.max(...[0,1,2,3].map(k=>Math.abs(before[r][c+k]-after[r][c+k])));
    total+=delta;maxCell=Math.max(maxCell,delta);
    if(delta>limits.cell)cells.push({row:r,column:c/CHANNELS,delta});
  }
  const mean=total/(before.length*before[0].length/CHANNELS);
  return {matches:!cells.length&&mean<=limits.mean,mean,maxCell,changedCells:cells.length,cells:cells.slice(0,12)};
}
