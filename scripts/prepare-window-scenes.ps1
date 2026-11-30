param([string]$Version = '0.1.139', [ValidateSet('original', 'winter')][string]$Set = 'original')
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$projectRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$sourceDirectory = Join-Path $projectRoot 'public/backgrounds/window-scenes'
$previewDirectory = Join-Path $projectRoot ('output/imagegen/window-scenes-' + $Version)
if (-not [System.IO.Path]::GetFullPath($previewDirectory).StartsWith($projectRoot + [System.IO.Path]::DirectorySeparatorChar)) { throw 'Invalid preview directory.' }
[System.IO.Directory]::CreateDirectory($previewDirectory) | Out-Null
$scenes = if ($Set -eq 'winter') { @(
  @('winter-fjord', 'Снежный фьорд'),
  @('winter-christmas-town', 'Рождественский город'),
  @('winter-polar-ice', 'Полярные льды'),
  @('winter-ice-wall', 'Великая ледяная стена'),
  @('winter-aurora-village', 'Северное сияние'),
  @('winter-frozen-castle', 'Зимняя крепость'),
  @('winter-snowy-forest', 'Заснеженный лес'),
  @('winter-glacier-valley', 'Долина ледников'),
  @('winter-dragon-peaks', 'Вершины драконов'),
  @('winter-ice-palace', 'Ледяной дворец')
) } else { @(
  @('elven-forest', 'Эльфийский лес'),
  @('floating-islands', 'Парящие острова'),
  @('northern-castle', 'Северная крепость'),
  @('dragon-valley', 'Долина драконов'),
  @('moonlit-harbor', 'Лунная гавань'),
  @('enchanted-waterfalls', 'Зачарованные водопады'),
  @('desert-palace', 'Дворец среди песков'),
  @('crystal-mountains', 'Хрустальные горы'),
  @('autumn-shire', 'Осенняя долина'),
  @('astral-sanctuary', 'Астральное святилище')
) }
$jpeg = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object MimeType -EQ 'image/jpeg'
function Save-Jpeg($Bitmap, [string]$Path, [long]$Quality) {
  $parameters = [System.Drawing.Imaging.EncoderParameters]::new(1)
  try {
    $parameters.Param[0] = [System.Drawing.Imaging.EncoderParameter]::new([System.Drawing.Imaging.Encoder]::Quality, $Quality)
    $Bitmap.Save($Path, $jpeg, $parameters)
  } finally { $parameters.Dispose() }
}
function Draw-Image($Graphics, $Image, [int]$X, [int]$Y, [int]$Width, [int]$Height) {
  $Graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $Graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
  $Graphics.DrawImage($Image, [System.Drawing.Rectangle]::new($X, $Y, $Width, $Height))
}
$sheet = [System.Drawing.Bitmap]::new(1240, 740, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
$sheetGraphics = [System.Drawing.Graphics]::FromImage($sheet)
$font = [System.Drawing.Font]::new('Georgia', 16, [System.Drawing.FontStyle]::Regular, [System.Drawing.GraphicsUnit]::Pixel)
$brush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(53, 39, 24))
$pen = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(169, 139, 82), 1)
$format = [System.Drawing.StringFormat]::new()
$format.Alignment = [System.Drawing.StringAlignment]::Center
$format.LineAlignment = [System.Drawing.StringAlignment]::Center
try {
  $sheetGraphics.Clear([System.Drawing.Color]::FromArgb(239, 223, 190))
  $sheetGraphics.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
  for ($index = 0; $index -lt $scenes.Count; $index++) {
    $id = $scenes[$index][0]
    $title = $scenes[$index][1]
    $source = [System.Drawing.Image]::FromFile((Join-Path $sourceDirectory ($id + '.png')))
    try {
      $full = [System.Drawing.Bitmap]::new($source.Width, $source.Height, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
      $fullGraphics = [System.Drawing.Graphics]::FromImage($full)
      try {
        Draw-Image $fullGraphics $source 0 0 $source.Width $source.Height
        Save-Jpeg $full (Join-Path $sourceDirectory ($id + '.jpg')) 92
      } finally { $fullGraphics.Dispose(); $full.Dispose() }
      $thumbWidth = 360
      $thumbHeight = [int][Math]::Round($source.Height / $source.Width * $thumbWidth)
      $thumb = [System.Drawing.Bitmap]::new($thumbWidth, $thumbHeight, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
      $thumbGraphics = [System.Drawing.Graphics]::FromImage($thumb)
      try {
        Draw-Image $thumbGraphics $source 0 0 $thumbWidth $thumbHeight
        Save-Jpeg $thumb (Join-Path $sourceDirectory ($id + '-thumb.jpg')) 86
      } finally { $thumbGraphics.Dispose(); $thumb.Dispose() }
      $x = 20 + ($index % 5) * 244
      $y = 20 + [int][Math]::Floor($index / 5) * 360
      Draw-Image $sheetGraphics $source $x $y 224 280
      $sheetGraphics.DrawRectangle($pen, $x - 1, $y - 1, 226, 282)
      $rectangle = [System.Drawing.RectangleF]::new($x, $y + 286, 224, 52)
      $sheetGraphics.DrawString($title, $font, $brush, $rectangle, $format)
    } finally { $source.Dispose() }
  }
  Save-Jpeg $sheet (Join-Path $previewDirectory 'all-scenes.jpg') 93
} finally {
  $format.Dispose(); $pen.Dispose(); $brush.Dispose(); $font.Dispose(); $sheetGraphics.Dispose(); $sheet.Dispose()
}
Get-ChildItem -LiteralPath $sourceDirectory -Filter '*.jpg' | Select-Object Name, Length
