# 仙台断面図 — Sendai Bus in Cross-Section

地下鉄南北線 旭ケ丘駅を発着する仙台市営バス13系統を、地形の起伏とともに3Dで可視化するWebアプリです。
[東京断面図 (tokyo-danmenzu)](https://tokyo-danmenzu.pages.dev/) にインスパイアされています。

![screenshot](docs/screenshot.png)

## 機能

- ダークテーマの3Dマップ(地形起伏を1.9倍強調)上に13系統を色分け表示
- **断面図モード**: 系統ごとの標高プロファイル(距離×標高、停留所付き)。グラフをなぞると地図上に位置が連動表示
- **走行モード**: 各系統のバスがルート上をアニメーション走行
- 系統バッジによる表示ON/OFF、停留所名表示切替、2D/3D切替

## 収録系統

41(台原駅) / 43・Y45・47(八乙女駅方面) / 49(南光台循環) / 50・X50・D50(鶴ケ谷方面) / 57(荒井駅) / S120・S220・S240(仙台駅前方面) / J240(東北大学病院前)

## 実行方法

静的サイトなので任意のHTTPサーバーで配信するだけです。

```
python -m http.server 8807
# → http://localhost:8807/
```

※地図タイル・ライブラリをCDNから読むため、オンライン環境が必要です。

## データ出典・クレジット

| 項目 | 出典 |
|---|---|
| 系統・停留所・座標 | [仙台市交通局 GTFS-JP](https://ckan.odpt.org/dataset/sendai_municipal_bus_realtime_information) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.ja)) |
| 経路形状 | [OSRM](http://project-osrm.org/) による道路ネットワーク推定 / © OpenStreetMap contributors |
| 標高 | [国土地理院 標高タイル(DEM10B)](https://maps.gsi.go.jp/development/ichiran.html) |
| 3D地形 | AWS Terrain Tiles (Terrarium) |
| ベースマップ | © [CARTO](https://carto.com/) / © OpenStreetMap contributors |
| 地図ライブラリ | [MapLibre GL JS](https://maplibre.org/) |

## 注意事項

- 経路形状は道路ネットワークからの推定であり、実際の運行経路と異なる場合があります。
- 標高・距離は概略値です。ダイヤ改正によりデータが古くなっている可能性があります。

## ファイル構成

```
index.html   … エントリーポイント(UI構造)
style.css    … ダークテーマのスタイル
app.js       … 地図・断面図・走行アニメーションのロジック
data.js      … 13系統の経路・停留所・標高データ(GTFS-JP等から生成した静的データ)
```
