import requests
import os
import time


class OsmDownloader:

    def __init__(self):
        self.overpass_url = "http://overpass-api.de/api/interpreter"

        self.provinces = [
            "Beijing", "Shanghai", "Tianjin", "Chongqing",
            "Hebei", "Henan", "Shandong", "Shanxi", "Shaanxi",
            "Jiangsu", "Zhejiang", "Anhui", "Fujian", "Jiangxi",
            "Hubei", "Hunan", "Guangdong Province", "Guangxi", "Hainan Province",
            "Sichuan", "Guizhou", "Yunnan", "Tibet",
            "Inner Mongolia", "Ningxia", "Xinjiang", "Qinghai", "Gansu",
            "Heilongjiang", "Jilin", "Liaoning"
        ]

        self.file_name_mapping = {
            "Guangdong Province": "guangdong",
            "Hainan Province": "hainan",
            "Inner Mongolia": "innermongolia"
        }

        self.query_template = """
        [out:xml][timeout:600];
        area["name:en"="{province}"]["admin_level"="4"]["boundary"="administrative"]->.searchArea;
        (
            node["railway"](area.searchArea);
            way["railway"](area.searchArea);
            relation["railway"](area.searchArea);
        );
        out body;
        >;
        out skel qt;
        """

    def get_filename(self, province_name):
        if province_name in self.file_name_mapping:
            return self.file_name_mapping[province_name]
        return province_name.lower()

    def download_osm_file(self, output_dir="data/osm"):
        os.makedirs(output_dir, exist_ok=True)

        for province in self.provinces:
            print(f"Downloading railway data for {province}...")
            query = self.query_template.format(province=province)

            success = False
            while not success:
                try:
                    response = requests.post(self.overpass_url, data=query, timeout=600)
                    response.raise_for_status()
                    success = True
                except requests.exceptions.Timeout:
                    print(f"Timeout querying {province}. Retrying in 10 seconds...")
                    time.sleep(10)
                except requests.exceptions.RequestException as e:
                    print(f"Error querying {province}: {e}. Retrying in 10 seconds...")
                    time.sleep(10)

            try:
                filename = f"{output_dir}/{self.get_filename(province)}.osm"
                with open(filename, "w", encoding="utf-8") as f:
                    f.write(response.text)
                print(f"{province} saved as {filename} successfully.")
            except Exception as e:
                print(f"Error writing file for {province}: {e}")

        print("\nDownload completed!")


def main():
    downloader = OsmDownloader()
    downloader.download_osm_file()


if __name__ == "__main__":
    main()
