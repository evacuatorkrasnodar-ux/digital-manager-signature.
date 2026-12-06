using System.Drawing;
using System.Windows.Forms;
namespace SEYVEO.AudioStudio;
internal sealed class SpectrumView : Control
{
    private float?[] levels=new float?[31];
    public SpectrumView(){DoubleBuffered=true;Height=112;Width=1100;BackColor=Color.White;}
    public void UpdateLevels(float?[] values){if(values.Length!=31)return;levels=values;Invalidate();}
    protected override void OnPaint(PaintEventArgs e)
    {
        base.OnPaint(e);
        int h=Math.Max(1,Height-22);
        float step=Width/31f;
        using var fill=new SolidBrush(Color.FromArgb(33,109,104));
        using var grid=new Pen(Color.FromArgb(220,225,225));
        using var text=new SolidBrush(Color.DimGray);
        using var font=new Font("Segoe UI",8);
        for(int j=0;j<=3;j++)e.Graphics.DrawLine(grid,0,h*j/3,Width,h*j/3);
        for(int i=0;i<levels.Length;i++)
        {
            float x=i*step+2;
            if(levels[i] is float v&&float.IsFinite(v))
            {
                float height=h*Math.Clamp((v+90)/90,0,1);
                e.Graphics.FillRectangle(fill,x,h-height,Math.Max(1,step-4),height);
            }
            if(i%5==0||i==30)
            {
                int hz=global::Program.Bands[i];
                string label=hz>=1000?(hz/1000f).ToString("0.#")+"k":hz.ToString();
                e.Graphics.DrawString(label,font,text,Math.Clamp(x-3,0,Math.Max(0,Width-28)),h+2);
            }
        }
    }
}
