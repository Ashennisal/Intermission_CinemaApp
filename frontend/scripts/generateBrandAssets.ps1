Add-Type -AssemblyName System.Drawing

function New-RoundedPath([float]$x, [float]$y, [float]$width, [float]$height, [float]$radius) {
  $path = [System.Drawing.Drawing2D.GraphicsPath]::new()
  $diameter = $radius * 2
  $path.AddArc($x, $y, $diameter, $diameter, 180, 90)
  $path.AddArc($x + $width - $diameter, $y, $diameter, $diameter, 270, 90)
  $path.AddArc($x + $width - $diameter, $y + $height - $diameter, $diameter, $diameter, 0, 90)
  $path.AddArc($x, $y + $height - $diameter, $diameter, $diameter, 90, 90)
  $path.CloseFigure()
  return $path
}

function Save-BrandIcon([string]$target, [int]$size) {
  $bitmap = [System.Drawing.Bitmap]::new($size, $size)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $graphics.ScaleTransform($size / 1024.0, $size / 1024.0)
  $dark = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(11, 11, 16))
  $red = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(229, 9, 20))
  $white = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::White)
  $graphics.FillRectangle($dark, 0, 0, 1024, 1024)
  $tile = New-RoundedPath 166 166 692 692 160
  $graphics.FillPath($red, $tile)
  $strip = New-RoundedPath 275 274 474 476 58
  $graphics.FillPath($white, $strip)
  $screen = New-RoundedPath 361 274 302 476 18
  $graphics.FillPath($dark, $screen)
  foreach ($top in @(322, 448, 574)) {
    $leftHole = New-RoundedPath 303 $top 30 70 11
    $rightHole = New-RoundedPath 691 $top 30 70 11
    $graphics.FillPath($red, $leftHole)
    $graphics.FillPath($red, $rightHole)
    $leftHole.Dispose()
    $rightHole.Dispose()
  }
  $play = [System.Drawing.PointF[]]@(
    [System.Drawing.PointF]::new(450, 384),
    [System.Drawing.PointF]::new(450, 638),
    [System.Drawing.PointF]::new(622, 511)
  )
  $graphics.FillPolygon($white, $play)
  $bitmap.Save($target, [System.Drawing.Imaging.ImageFormat]::Png)
  $tile.Dispose(); $strip.Dispose(); $screen.Dispose()
  $dark.Dispose(); $red.Dispose(); $white.Dispose()
  $graphics.Dispose(); $bitmap.Dispose()
}

$assets = Join-Path $PSScriptRoot '..\assets'
Save-BrandIcon (Join-Path $assets 'icon.png') 1024
Save-BrandIcon (Join-Path $assets 'adaptive-icon.png') 1024
Save-BrandIcon (Join-Path $assets 'splash-icon.png') 1024
Save-BrandIcon (Join-Path $assets 'favicon.png') 64
